"""Unified Ingestion Pipeline: Input Receiver -> Source Storage -> Language -> Extraction -> Decision."""

from __future__ import annotations

import time
from datetime import datetime
from typing import Any, Optional

from sqlalchemy.orm import Session

from app.core.logging import get_logger
from app.core.metrics import metrics
from app.models.source import Source
from app.providers.base import LLMProvider
from app.schemas.memory import DecisionDetail, IngestResponse
from app.services.conflict_service import assess_fact_against_matches
from app.services.decision_service import apply_decision
from app.services.embedding_service import embedding_service
from app.services.language_service import detect_language
from app.services.matcher_service import find_matching_memories

logger = get_logger("ingestion_service")

DEFAULT_SOURCE_RELIABILITY = {
    "official_report": 0.95,
    "document": 0.85,
    "api_event": 0.85,
    "voice": 0.80,
    "manual": 0.80,
    "chat": 0.75,
    "unverified_message": 0.40,
}


def default_reliability_for_source(source_type: str, override: Optional[float] = None) -> float:
    if override is not None:
        return max(0.0, min(1.0, float(override)))
    return DEFAULT_SOURCE_RELIABILITY.get(source_type.lower(), 0.70)


def ingest_content(
    db: Session,
    owner_id: str,
    content: str,
    provider: LLMProvider,
    source_type: str = "chat",
    reliability_score: Optional[float] = None,
    language_hint: Optional[str] = None,
    conversation_id: Optional[str] = None,
    attachment_id: Optional[str] = None,
    content_reference: str = "",
    context_hint: Optional[dict[str, Any]] = None,
    metadata: Optional[dict[str, Any]] = None,
    event_timestamp: Optional[datetime] = None,
    default_scope: str = "entity",
) -> IngestResponse:
    """Persist original source first, then extract and resolve structured memories transactionally."""
    started = time.perf_counter()
    detected_lang = detect_language(content, language_hint)
    reliability = default_reliability_for_source(source_type, reliability_score)

    # Step 1: Always preserve the original source first (retryable if extraction fails)
    source = Source(
        owner_id=owner_id,
        conversation_id=conversation_id,
        attachment_id=attachment_id,
        source_type=source_type,
        reliability_score=reliability,
        original_content=content,
        original_content_reference=content_reference or f"{source_type}://{owner_id}",
        original_language=detected_lang,
        processing_status="pending",
        metadata_=metadata or {},
    )
    db.add(source)
    db.commit()
    db.refresh(source)

    return _process_source(
        db=db,
        source=source,
        provider=provider,
        context_hint=context_hint,
        conversation_id=conversation_id,
        event_timestamp=event_timestamp,
        default_scope=default_scope,
        started=started,
    )


def retry_failed_source(
    db: Session,
    source: Source,
    provider: LLMProvider,
) -> IngestResponse:
    """Retry fact extraction and lifecycle processing on a previously saved source."""
    return _process_source(
        db=db,
        source=source,
        provider=provider,
        context_hint=None,
        conversation_id=source.conversation_id,
        event_timestamp=source.created_at,
        default_scope="entity",
        started=time.perf_counter(),
    )


def _chunk_text_for_extraction(text: str, max_chars: int = 3500) -> list[str]:
    """Split large documents along paragraph/line boundaries so LLM/rule extraction scales to large inputs."""
    cleaned = text.strip()
    if len(cleaned) <= max_chars:
        return [cleaned] if cleaned else []

    chunks: list[str] = []
    current: list[str] = []
    current_len = 0
    for para in cleaned.splitlines():
        line = para.strip()
        if not line:
            continue
        if current_len + len(line) + 1 > max_chars and current:
            chunks.append("\n".join(current))
            current = [line]
            current_len = len(line)
        else:
            current.append(line)
            current_len += len(line) + 1
    if current:
        chunks.append("\n".join(current))
    return chunks


def _process_source(
    db: Session,
    source: Source,
    provider: LLMProvider,
    context_hint: Optional[dict[str, Any]],
    conversation_id: Optional[str],
    event_timestamp: Optional[datetime],
    default_scope: str,
    started: float,
) -> IngestResponse:
    decisions: list[DecisionDetail] = []
    created_count = 0
    updated_count = 0
    conflict_count = 0

    try:
        chunks = _chunk_text_for_extraction(source.original_content)
        extracted_facts = []
        should_store = False
        for chunk in chunks:
            batch = provider.extract_memories(
                text=chunk,
                language=source.original_language,
                context_hint=context_hint,
            )
            if batch.should_store_memory and batch.facts:
                should_store = True
                extracted_facts.extend(batch.facts)

        extraction_method = f"{provider.provider_name}/{provider.model_name}"

        if not should_store or not extracted_facts:
            source.processing_status = "skipped"
            source.error_message = None
            db.commit()
            metrics.record_latency("ingestion_ms", (time.perf_counter() - started) * 1000)
            return IngestResponse(
                success=True,
                source_id=source.id,
                detected_language=source.original_language,
                processing_status="skipped",
                decisions=[],
            )

        for fact in extracted_facts:
            if not fact.language:
                fact.language = source.original_language
            if not fact.scope:
                fact.scope = default_scope  # type: ignore[assignment]
            if context_hint:
                merged_ctx = dict(context_hint)
                merged_ctx.update(fact.context or {})
                fact.context = merged_ctx

            passage_text = (
                f"{fact.entity} {fact.attribute} {fact.value} "
                + " ".join(f"{k}:{v}" for k, v in (fact.context or {}).items())
            )
            embedding = embedding_service.embed_passage(passage_text)

            matches = find_matching_memories(
                db=db,
                owner_id=source.owner_id,
                entity_name=fact.entity,
                attribute=fact.attribute,
                context=fact.context,
                candidate_embedding=embedding,
            )
            assessment = assess_fact_against_matches(
                db=db,
                fact=fact,
                matches=matches,
                incoming_source=source,
                provider=provider,
            )
            detail = apply_decision(
                db=db,
                owner_id=source.owner_id,
                fact=fact,
                embedding=embedding,
                source=source,
                assessment=assessment,
                extraction_method=extraction_method,
                conversation_id=conversation_id,
                event_timestamp=event_timestamp,
            )
            decisions.append(detail)
            if detail.decision in ("CREATE", "COEXIST"):
                created_count += 1
            elif detail.decision == "UPDATE":
                created_count += 1
                updated_count += 1
            elif detail.decision == "REVIEW":
                conflict_count += 1

        source.processing_status = "processed"
        source.error_message = None
        db.commit()
        metrics.record_latency("ingestion_ms", (time.perf_counter() - started) * 1000)

        return IngestResponse(
            success=True,
            source_id=source.id,
            detected_language=source.original_language,
            processing_status="processed",
            decisions=decisions,
            memories_created=created_count,
            memories_updated=updated_count,
            conflicts_created=conflict_count,
        )
    except Exception as exc:
        db.rollback()
        logger.error("Ingestion failed for source %s: %s", source.id, exc)
        # Persist failure status separately so the source remains retryable
        persisted_src = db.get(Source, source.id)
        if persisted_src is not None:
            persisted_src.processing_status = "failed"
            persisted_src.error_message = str(exc)[:1000]
            db.commit()
        metrics.record_latency("ingestion_ms", (time.perf_counter() - started) * 1000)
        return IngestResponse(
            success=False,
            source_id=source.id,
            detected_language=source.original_language,
            processing_status="failed",
            decisions=[],
        )
