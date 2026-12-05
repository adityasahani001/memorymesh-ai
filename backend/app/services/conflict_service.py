"""Conflict Detection Engine: detects duplicates, context variants, temporal updates, and contradictions."""

from __future__ import annotations

import time
from dataclasses import dataclass
from typing import Any, Optional

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.metrics import metrics
from app.models.memory import Memory, MemorySource
from app.models.source import Source
from app.providers.base import LLMProvider
from app.schemas.memory import ExtractedFact
from app.services.matcher_service import (
    CandidateMatch,
    contexts_conflict_free_different,
    contexts_match,
    normalize_attribute,
    normalize_fact_value,
    normalize_identifier,
)
from app.services.temporal_service import parse_evidence_datetime


@dataclass
class ConflictAssessment:
    decision: str  # CREATE | UPDATE | COEXIST | MERGE | REJECT | REVIEW
    conflict_type: str  # none | duplicate | contextual_difference | temporal_update | source_disagreement | direct_contradiction
    reason: str
    confidence: float
    target_memory: Optional[Memory] = None
    suggested_resolution: str = "REVIEW"


def _get_max_source_reliability(db: Session, memory_id: str) -> float:
    stmt = (
        select(Source.reliability_score)
        .join(MemorySource, MemorySource.source_id == Source.id)
        .where(MemorySource.memory_id == memory_id)
    )
    scores = list(db.scalars(stmt).all())
    return max(scores) if scores else 0.75


def assess_fact_against_matches(
    db: Session,
    fact: ExtractedFact,
    matches: list[CandidateMatch],
    incoming_source: Source,
    provider: LLMProvider,
) -> ConflictAssessment:
    """Evaluate an incoming fact against matched existing memories using hybrid rules + LLM."""
    started = time.perf_counter()

    if fact.confidence < 0.2:
        metrics.record_latency("conflict_detection_ms", (time.perf_counter() - started) * 1000)
        return ConflictAssessment(
            decision="REJECT",
            conflict_type="low_confidence",
            reason="Extracted fact confidence is below minimum acceptance threshold (0.20).",
            confidence=fact.confidence,
        )

    incoming_norm_val = normalize_fact_value(fact.value, fact.normalized_value)
    incoming_entity_norm = normalize_identifier(fact.entity)
    incoming_attr_norm = normalize_attribute(fact.attribute)
    incoming_valid_from = parse_evidence_datetime(fact.valid_from)

    # Filter matches sharing the same entity + attribute (allow cross-entity semantic matching only for generic/aliased entities)
    generic_entities = {"user", "server", "general"}
    same_key_matches = [
        m
        for m in matches
        if (
            normalize_identifier(m.memory.entity_name) == incoming_entity_norm
            and normalize_attribute(m.memory.attribute) == incoming_attr_norm
        )
        or (
            m.match_type == "semantic"
            and normalize_attribute(m.memory.attribute) == incoming_attr_norm
            and bool(fact.context)
            and contexts_match(m.memory.context, fact.context)
            and (
                incoming_entity_norm in generic_entities
                or normalize_identifier(m.memory.entity_name) in generic_entities
            )
        )
    ]

    if not same_key_matches:
        metrics.record_latency("conflict_detection_ms", (time.perf_counter() - started) * 1000)
        return ConflictAssessment(
            decision="CREATE",
            conflict_type="none",
            reason="No existing memory found for this entity and attribute.",
            confidence=fact.confidence,
        )

    # 1. Exact context match checks (duplicate, temporal update, or contradiction)
    exact_ctx_matches = [
        m for m in same_key_matches if contexts_match(m.memory.context, fact.context)
    ]

    if exact_ctx_matches:
        existing = exact_ctx_matches[0].memory
        existing_norm_val = normalize_fact_value(existing.value, existing.normalized_value)

        # Duplicate check (handles exact + cross-lingual normalized value duplicates)
        if existing_norm_val == incoming_norm_val:
            metrics.record_latency("conflict_detection_ms", (time.perf_counter() - started) * 1000)
            return ConflictAssessment(
                decision="MERGE",
                conflict_type="duplicate",
                reason=(
                    f"Duplicate fact detected for {fact.entity}.{fact.attribute} "
                    f"(value='{fact.value}', context={fact.context}); preserving additional source evidence."
                ),
                confidence=max(existing.confidence, fact.confidence),
                target_memory=existing,
            )

        # Different value in the SAME context -> evaluate temporal progression & source reliability
        existing_rel = _get_max_source_reliability(db, existing.id)
        incoming_rel = incoming_source.reliability_score

        # Never automatically trust an unverified / weaker source over established evidence
        if incoming_source.source_type == "unverified_message" or incoming_rel < 0.55:
            metrics.record_latency("conflict_detection_ms", (time.perf_counter() - started) * 1000)
            return ConflictAssessment(
                decision="REVIEW",
                conflict_type="source_disagreement",
                reason=(
                    f"Unverified/low-reliability source ({incoming_source.source_type}, reliability={incoming_rel:.2f}) "
                    f"contradicts established memory '{existing.value}' (reliability={existing_rel:.2f}). "
                    "Flagged for review instead of overwriting."
                ),
                confidence=0.45,
                target_memory=existing,
                suggested_resolution="KEEP_EXISTING",
            )

        # Explicit temporal migration or authoritative upgrade -> UPDATE
        has_newer_evidence_date = (
            incoming_valid_from is not None
            and (existing.valid_from is None or incoming_valid_from >= existing.valid_from)
        )
        is_migration = fact.event_type in ("migration", "update", "change", "progress")
        has_higher_authority = incoming_rel >= existing_rel + 0.15

        if (is_migration or has_newer_evidence_date or has_higher_authority) and incoming_rel >= existing_rel - 0.05:
            metrics.record_latency("conflict_detection_ms", (time.perf_counter() - started) * 1000)
            return ConflictAssessment(
                decision="UPDATE",
                conflict_type="temporal_update",
                reason=(
                    f"Verified {fact.event_type} updates {fact.entity}.{fact.attribute} "
                    f"from '{existing.value}' to '{fact.value}' while preserving history."
                ),
                confidence=min(0.98, max(fact.confidence, incoming_rel)),
                target_memory=existing,
                suggested_resolution="ACCEPT_NEW",
            )

        # Ambiguous contradiction -> ask provider for semantic interpretation, default to REVIEW if unclear
        llm_analysis = provider.analyze_conflicts(
            existing_memory={
                "entity": existing.entity_name,
                "attribute": existing.attribute,
                "value": existing.value,
                "context": existing.context,
                "valid_from": existing.valid_from.isoformat() if existing.valid_from else None,
            },
            candidate_fact=fact.model_dump(),
            existing_reliability=existing_rel,
            incoming_reliability=incoming_rel,
        )
        suggested = llm_analysis.get("decision", "REVIEW")
        # Guardrail: LLM cannot force UPDATE when reliability is equal/ambiguous without migration evidence
        if suggested == "UPDATE" and not (has_higher_authority or is_migration or has_newer_evidence_date):
            suggested = "REVIEW"

        metrics.record_latency("conflict_detection_ms", (time.perf_counter() - started) * 1000)
        return ConflictAssessment(
            decision="REVIEW" if suggested not in ("COEXIST", "REJECT") else suggested,
            conflict_type=str(llm_analysis.get("conflict_type", "direct_contradiction")),
            reason=str(
                llm_analysis.get(
                    "reason",
                    f"Conflicting values '{existing.value}' vs '{fact.value}' require review.",
                )
            ),
            confidence=float(llm_analysis.get("confidence", 0.55)),
            target_memory=existing,
            suggested_resolution="ACCEPT_NEW" if llm_analysis.get("decision") == "UPDATE" else "KEEP_EXISTING",
        )

    # 2. Different context for same entity + attribute -> COEXIST!
    other_ctx_mem = same_key_matches[0].memory
    if contexts_conflict_free_different(other_ctx_mem.context, fact.context):
        metrics.record_latency("conflict_detection_ms", (time.perf_counter() - started) * 1000)
        return ConflictAssessment(
            decision="COEXIST",
            conflict_type="contextual_difference",
            reason=(
                f"Context differs ({fact.context} vs {other_ctx_mem.context}); "
                f"both '{other_ctx_mem.value}' and '{fact.value}' are valid in their respective contexts."
            ),
            confidence=fact.confidence,
            target_memory=other_ctx_mem,
        )

    metrics.record_latency("conflict_detection_ms", (time.perf_counter() - started) * 1000)
    return ConflictAssessment(
        decision="CREATE",
        conflict_type="none",
        reason="No conflicting memory found.",
        confidence=fact.confidence,
    )
