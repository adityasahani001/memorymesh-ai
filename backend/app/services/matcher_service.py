"""Memory Matcher: combines exact entity/attribute/context matching with multilingual embeddings."""

from __future__ import annotations

import re
import time
from dataclasses import dataclass
from typing import Any, Optional

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.metrics import metrics
from app.models.entity import Entity
from app.models.memory import Memory
from app.services.embedding_service import embedding_service


def normalize_identifier(text: str) -> str:
    return re.sub(r"\s+", " ", text.strip().lower())


def normalize_attribute(attr: str) -> str:
    cleaned = re.sub(r"[^a-zA-Z0-9]+", "_", attr.strip().lower()).strip("_")
    return cleaned or "fact"


def normalize_fact_value(value: str, normalized_hint: Optional[str] = None) -> str:
    candidate = (normalized_hint or value).strip().lower()
    # Normalize "python 3.12" -> "3.12" when comparing version strings
    ver_match = re.fullmatch(r"(?:python|postgres|postgresql|node|nodejs|java|redis)\s+v?(\d+(?:\.\d+)*)", candidate)
    if ver_match:
        return ver_match.group(1)
    return re.sub(r"\s+", " ", candidate)


def contexts_match(ctx_a: dict[str, Any] | None, ctx_b: dict[str, Any] | None) -> bool:
    a = {str(k).lower(): str(v).lower() for k, v in (ctx_a or {}).items() if v is not None}
    b = {str(k).lower(): str(v).lower() for k, v in (ctx_b or {}).items() if v is not None}
    return a == b


def contexts_conflict_free_different(
    ctx_a: dict[str, Any] | None, ctx_b: dict[str, Any] | None
) -> bool:
    """Return True when both contexts specify distinct values for a shared key (e.g. production vs testing)."""
    a = {str(k).lower(): str(v).lower() for k, v in (ctx_a or {}).items() if v is not None}
    b = {str(k).lower(): str(v).lower() for k, v in (ctx_b or {}).items() if v is not None}
    if a == b:
        return False
    shared_keys = set(a.keys()) & set(b.keys())
    if any(a[k] != b[k] for k in shared_keys):
        return True
    # One has explicit context (e.g. testing) and the other has none or different keys
    return bool(a) != bool(b) or a != b


@dataclass
class CandidateMatch:
    memory: Memory
    match_type: str  # exact_key | context_variant | semantic
    similarity: float


def get_or_create_entity(
    db: Session,
    owner_id: str,
    entity_name: str,
    entity_type: str = "general",
) -> Entity:
    norm = normalize_identifier(entity_name)
    entity = db.scalar(
        select(Entity).where(Entity.owner_id == owner_id, Entity.normalized_name == norm)
    )
    if entity is None:
        entity = Entity(
            owner_id=owner_id,
            entity_type=entity_type or "general",
            name=entity_name.strip(),
            normalized_name=norm,
        )
        db.add(entity)
        db.flush()
    return entity


def find_matching_memories(
    db: Session,
    owner_id: str,
    entity_name: str,
    attribute: str,
    context: dict[str, Any],
    candidate_embedding: list[float],
    limit: int = 10,
) -> list[CandidateMatch]:
    """Retrieve existing current/disputed memories for matching and conflict detection."""
    started = time.perf_counter()
    norm_entity = normalize_identifier(entity_name)
    norm_attr = normalize_attribute(attribute)

    existing_rows = list(
        db.scalars(
            select(Memory).where(
                Memory.owner_id == owner_id,
                Memory.status.in_(["current", "disputed"]),
            )
        ).all()
    )

    matches: list[CandidateMatch] = []
    seen_ids: set[str] = set()

    for mem in existing_rows:
        mem_entity_norm = normalize_identifier(mem.entity_name)
        mem_attr_norm = normalize_attribute(mem.attribute)
        sim = embedding_service.cosine_similarity(candidate_embedding, mem.embedding)

        if mem_entity_norm == norm_entity and mem_attr_norm == norm_attr:
            mtype = "exact_key" if contexts_match(mem.context, context) else "context_variant"
            matches.append(CandidateMatch(memory=mem, match_type=mtype, similarity=max(sim, 0.95 if mtype == "exact_key" else 0.85)))
            seen_ids.add(mem.id)
        elif sim >= 0.72 and mem.id not in seen_ids:
            matches.append(CandidateMatch(memory=mem, match_type="semantic", similarity=sim))
            seen_ids.add(mem.id)

    matches.sort(key=lambda m: (m.match_type == "exact_key", m.similarity), reverse=True)
    metrics.record_latency("retrieval_ms", (time.perf_counter() - started) * 1000)
    return matches[:limit]
