"""Context-aware, temporal, conflict-aware retrieval and grounded answer generation."""

from __future__ import annotations

import re
import time
import uuid
from datetime import datetime, timezone
from typing import Any, Optional

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.metrics import metrics
from app.models.memory import Conflict, ConflictMemory, Memory, MemorySource
from app.models.source import Source
from app.providers.base import LLMProvider
from app.schemas.query import AnswerPayload, QueryRequest, QueryResponse, RetrievalStatus, TemporalScope
from app.services.embedding_service import embedding_service
from app.services.language_service import detect_language
from app.services.temporal_service import is_currently_valid

_HISTORICAL_KEYWORDS = (
    "previously", "before", "history", "historical", "used to", "old", "earlier",
    "changed", "replaced", "why did you replace", "pehle", "purana", "itihaas",
)


def _infer_context_filter(query: str, explicit: dict[str, Any]) -> dict[str, Any]:
    ctx = {str(k).lower(): str(v).lower() for k, v in (explicit or {}).items() if v is not None}
    if "environment" not in ctx:
        lower = query.lower()
        if any(w in lower for w in ("production", "prod ")):
            ctx["environment"] = "production"
        elif any(w in lower for w in ("testing", "test ", "qa ")):
            ctx["environment"] = "testing"
        elif "staging" in lower:
            ctx["environment"] = "staging"
    return ctx


def _infer_temporal_scope(query: str, explicit: Optional[TemporalScope]) -> TemporalScope:
    if explicit is not None:
        return explicit
    lower = query.lower()
    if any(k in lower for k in _HISTORICAL_KEYWORDS):
        return "all"
    return "current"


def serialize_memory_with_sources(db: Session, mem: Memory) -> dict[str, Any]:
    links = db.execute(
        select(MemorySource, Source)
        .join(Source, Source.id == MemorySource.source_id)
        .where(MemorySource.memory_id == mem.id)
    ).all()
    sources_out = [
        {
            "source_id": src.id,
            "source_type": src.source_type,
            "reliability_score": src.reliability_score,
            "evidence_type": link.evidence_type,
            "supporting_text": link.supporting_text,
            "extraction_method": link.extraction_method,
            "original_language": src.original_language,
            "created_at": src.created_at.isoformat(),
        }
        for link, src in links
    ]
    return {
        "id": mem.id,
        "owner_id": mem.owner_id,
        "entity_id": mem.entity_id,
        "conversation_id": mem.conversation_id,
        "scope": mem.scope,
        "entity_name": mem.entity_name,
        "attribute": mem.attribute,
        "value": mem.value,
        "normalized_value": mem.normalized_value,
        "context": mem.context,
        "language": mem.language,
        "confidence": mem.confidence,
        "status": mem.status,
        "valid_from": mem.valid_from.isoformat() if mem.valid_from else None,
        "valid_to": mem.valid_to.isoformat() if mem.valid_to else None,
        "created_at": mem.created_at.isoformat(),
        "updated_at": mem.updated_at.isoformat(),
        "superseded_by": mem.superseded_by,
        "sources": sources_out,
    }


def _score_memory(
    mem: Memory,
    query_text: str,
    query_vec: list[float],
    entity_hint: Optional[str],
    context_filter: dict[str, Any],
) -> float:
    q_lower = query_text.lower()
    q_tokens = set(re.findall(r"[a-zA-Z0-9._\u0900-\u097F]+", q_lower))
    mem_text = f"{mem.entity_name} {mem.attribute} {mem.value} {' '.join(f'{k} {v}' for k, v in (mem.context or {}).items())}".lower()
    mem_tokens = set(re.findall(r"[a-zA-Z0-9._\u0900-\u097F]+", mem_text))

    overlap = len(q_tokens & mem_tokens) / max(1, len(q_tokens))
    sim = embedding_service.cosine_similarity(query_vec, mem.embedding)
    score = 0.55 * max(0.0, sim) + 0.45 * overlap

    if entity_hint and entity_hint.lower() in mem.entity_name.lower():
        score += 0.35
    elif mem.entity_name.lower() in q_lower:
        score += 0.30

    if context_filter:
        mem_ctx = {str(k).lower(): str(v).lower() for k, v in (mem.context or {}).items()}
        for k, v in context_filter.items():
            if mem_ctx.get(k) == v:
                score += 0.35
            elif k in mem_ctx and mem_ctx[k] != v:
                score -= 0.45

    if any(w in q_lower for w in ("everything", "about me", "all", "what do you know")):
        score = max(score, 0.45)

    return score


def query_memories(
    db: Session,
    user_id: str,
    request: QueryRequest,
    provider: LLMProvider,
    user_preferred_language: str = "en",
) -> QueryResponse:
    """Execute context-aware, temporal, conflict-aware memory retrieval for the authenticated user."""
    started = time.perf_counter()
    query_id = f"query_{uuid.uuid4().hex[:10]}"
    detected_q_lang = detect_language(request.query)
    target_lang = request.target_language or (
        detected_q_lang if detected_q_lang in ("en", "hi", "hinglish", "es", "pt") else user_preferred_language
    )
    temporal_scope = _infer_temporal_scope(request.query, request.temporal_scope)
    context_filter = _infer_context_filter(request.query, request.context_filter)
    query_vec = embedding_service.embed_query(request.query)
    now = datetime.now(timezone.utc)

    all_memories = list(
        db.scalars(select(Memory).where(Memory.owner_id == user_id)).all()
    )

    scored: list[tuple[float, Memory]] = []
    for mem in all_memories:
        # Strict context filter when user explicitly specified environment/context
        if context_filter:
            mem_ctx = {str(k).lower(): str(v).lower() for k, v in (mem.context or {}).items()}
            if any(k in mem_ctx and mem_ctx[k] != v for k, v in context_filter.items()):
                continue
        sc = _score_memory(mem, request.query, query_vec, request.entity_name, context_filter)
        if sc >= 0.12 or len(all_memories) <= 5:
            scored.append((sc, mem))

    scored.sort(key=lambda pair: pair[0], reverse=True)
    matched_memories = [m for sc, m in scored if sc >= 0.12]
    if not matched_memories and any(w in request.query.lower() for w in ("know about", "summary", "conflicts", "uncertain")):
        matched_memories = [m for _, m in scored[:10]]

    current_serialized: list[dict[str, Any]] = []
    historical_serialized: list[dict[str, Any]] = []
    source_map: dict[str, dict[str, Any]] = {}

    for mem in matched_memories:
        serialized = serialize_memory_with_sources(db, mem)
        for src in serialized["sources"]:
            source_map[src["source_id"]] = src

        if is_currently_valid(mem.status, mem.valid_from, mem.valid_to, now):
            current_serialized.append(serialized)
        elif mem.status in ("historical", "superseded"):
            if request.include_historical or temporal_scope in ("historical", "all"):
                historical_serialized.append(serialized)

    # Fetch unresolved or relevant conflicts for the matched memories
    matched_ids = {m.id for m in matched_memories}
    conflicts_out: list[dict[str, Any]] = []
    user_conflicts = list(
        db.scalars(select(Conflict).where(Conflict.owner_id == user_id)).all()
    )
    for conf in user_conflicts:
        cm_rows = list(
            db.scalars(select(ConflictMemory).where(ConflictMemory.conflict_id == conf.id)).all()
        )
        cm_ids = {cm.memory_id for cm in cm_rows}
        if not matched_ids or (cm_ids & matched_ids) or "conflict" in request.query.lower() or "uncertain" in request.query.lower():
            conflicts_out.append(
                {
                    "id": conf.id,
                    "conflict_type": conf.conflict_type,
                    "status": conf.status,
                    "decision": conf.decision,
                    "suggested_decision": conf.suggested_decision,
                    "confidence": conf.confidence,
                    "reason": conf.reason,
                    "memory_ids": list(cm_ids),
                    "created_at": conf.created_at.isoformat(),
                }
            )

    unresolved_conflicts = [c for c in conflicts_out if c["status"] == "unresolved"]

    if not current_serialized and not historical_serialized and not unresolved_conflicts:
        retrieval_status: RetrievalStatus = "not_found"
    elif unresolved_conflicts:
        retrieval_status = "conflict_unresolved"
    elif temporal_scope == "current" and not current_serialized and historical_serialized:
        retrieval_status = "partial"
    else:
        retrieval_status = "found"

    # When user specifically asks historical-only, hide current unless relevant, but keep API fields consistent
    visible_current = [] if temporal_scope == "historical" else current_serialized
    sources_list = list(source_map.values())

    gen = provider.generate_response(
        query=request.query,
        target_language=target_lang,
        current_memories=visible_current,
        historical_memories=historical_serialized,
        conflicts=conflicts_out,
        sources=sources_list,
    )

    metrics.record_latency("retrieval_ms", (time.perf_counter() - started) * 1000)
    return QueryResponse(
        success=True,
        schema_version="1.0.0",
        query_id=query_id,
        user_id=user_id,
        answer=AnswerPayload(
            text=gen["text"],
            confidence=float(gen["confidence"]),
            language=target_lang,
            explanation=gen.get("explanation", ""),
        ),
        memories=visible_current,
        historical_memories=historical_serialized,
        conflicts=conflicts_out,
        sources=sources_list,
        temporal_scope=temporal_scope,
        retrieval_status=retrieval_status,
    )
