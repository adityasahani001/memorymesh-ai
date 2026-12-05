"""Memory Decision Engine: atomically executes lifecycle decisions and records provenance & events."""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Optional

from sqlalchemy.orm import Session

from app.core.metrics import metrics
from app.models.memory import (
    Conflict,
    ConflictMemory,
    Memory,
    MemoryEvent,
    MemoryRelationship,
    MemorySource,
)
from app.models.source import Source
from app.schemas.memory import DecisionDetail, ExtractedFact
from app.services.conflict_service import ConflictAssessment
from app.services.matcher_service import get_or_create_entity, normalize_attribute, normalize_fact_value
from app.services.temporal_service import parse_evidence_datetime


def _snapshot_memory(mem: Memory) -> dict:
    return {
        "id": mem.id,
        "entity_name": mem.entity_name,
        "attribute": mem.attribute,
        "value": mem.value,
        "context": mem.context,
        "status": mem.status,
        "confidence": mem.confidence,
        "valid_from": mem.valid_from.isoformat() if mem.valid_from else None,
        "valid_to": mem.valid_to.isoformat() if mem.valid_to else None,
    }


def apply_decision(
    db: Session,
    owner_id: str,
    fact: ExtractedFact,
    embedding: list[float],
    source: Source,
    assessment: ConflictAssessment,
    extraction_method: str,
    conversation_id: Optional[str] = None,
    event_timestamp: Optional[datetime] = None,
) -> DecisionDetail:
    """Apply CREATE, UPDATE, COEXIST, MERGE, REJECT, or REVIEW inside the current transaction."""
    decision = assessment.decision
    target = assessment.target_memory
    now = event_timestamp or datetime.now(timezone.utc)
    valid_from = parse_evidence_datetime(fact.valid_from)
    valid_to = parse_evidence_datetime(fact.valid_to)

    if decision == "REJECT":
        metrics.increment("decisions_rejected")
        return DecisionDetail(
            decision="REJECT",
            entity=fact.entity,
            attribute=fact.attribute,
            value=fact.value,
            context=fact.context,
            reason=assessment.reason,
            confidence=assessment.confidence,
        )

    if decision == "MERGE" and target is not None:
        # Avoid duplicate memory record; attach corroborating source evidence if not already linked
        existing_link = db.get(MemorySource, (target.id, source.id))
        if existing_link is None:
            db.add(
                MemorySource(
                    memory_id=target.id,
                    source_id=source.id,
                    evidence_type="corroborating",
                    supporting_text=fact.supporting_text or source.original_content[:400],
                    extraction_method=extraction_method,
                    confidence=fact.confidence,
                )
            )
        prev = _snapshot_memory(target)
        target.confidence = round(min(0.99, max(target.confidence, fact.confidence) + 0.03), 3)
        target.updated_at = now
        db.add(
            MemoryEvent(
                owner_id=owner_id,
                memory_id=target.id,
                event_type="MERGED",
                previous_state=prev,
                new_state=_snapshot_memory(target),
                reason=assessment.reason,
                source_id=source.id,
            )
        )
        metrics.increment("decisions_merged")
        return DecisionDetail(
            decision="MERGE",
            memory_id=target.id,
            affected_memory_ids=[target.id],
            entity=target.entity_name,
            attribute=target.attribute,
            value=target.value,
            context=target.context,
            reason=assessment.reason,
            confidence=target.confidence,
        )

    entity_obj = get_or_create_entity(db, owner_id, fact.entity, fact.entity_type)
    norm_attr = normalize_attribute(fact.attribute)
    norm_val = normalize_fact_value(fact.value, fact.normalized_value)

    if decision == "UPDATE" and target is not None:
        prev_target = _snapshot_memory(target)
        new_mem = Memory(
            owner_id=owner_id,
            entity_id=entity_obj.id,
            conversation_id=conversation_id,
            scope=fact.scope,
            entity_name=entity_obj.name,
            attribute=norm_attr,
            value=fact.value,
            normalized_value=norm_val,
            context=fact.context,
            language=fact.language,
            embedding=embedding,
            confidence=assessment.confidence,
            status="current",
            valid_from=valid_from or now,
            valid_to=valid_to,
        )
        db.add(new_mem)
        db.flush()

        # Preserve historical memory with valid_to and superseded_by
        target.status = "historical"
        target.valid_to = valid_from or now
        target.superseded_by = new_mem.id
        target.updated_at = now

        db.add(
            MemorySource(
                memory_id=new_mem.id,
                source_id=source.id,
                evidence_type="primary",
                supporting_text=fact.supporting_text or source.original_content[:400],
                extraction_method=extraction_method,
                confidence=fact.confidence,
            )
        )
        db.add(
            MemoryRelationship(
                owner_id=owner_id,
                source_memory_id=new_mem.id,
                target_memory_id=target.id,
                relationship_type="SUPERSEDES",
                metadata_={"reason": assessment.reason},
            )
        )
        db.add(
            MemoryEvent(
                owner_id=owner_id,
                memory_id=target.id,
                event_type="SUPERSEDED",
                previous_state=prev_target,
                new_state=_snapshot_memory(target),
                reason=assessment.reason,
                source_id=source.id,
            )
        )
        db.add(
            MemoryEvent(
                owner_id=owner_id,
                memory_id=new_mem.id,
                event_type="CREATED",
                previous_state=None,
                new_state=_snapshot_memory(new_mem),
                reason=f"Supersedes memory {target.id}: {assessment.reason}",
                source_id=source.id,
            )
        )
        metrics.increment("memories_created")
        metrics.increment("memories_updated")
        return DecisionDetail(
            decision="UPDATE",
            memory_id=new_mem.id,
            affected_memory_ids=[target.id, new_mem.id],
            entity=new_mem.entity_name,
            attribute=new_mem.attribute,
            value=new_mem.value,
            context=new_mem.context,
            reason=assessment.reason,
            confidence=new_mem.confidence,
        )

    if decision == "REVIEW" and target is not None:
        candidate_mem = Memory(
            owner_id=owner_id,
            entity_id=entity_obj.id,
            conversation_id=conversation_id,
            scope=fact.scope,
            entity_name=entity_obj.name,
            attribute=norm_attr,
            value=fact.value,
            normalized_value=norm_val,
            context=fact.context,
            language=fact.language,
            embedding=embedding,
            confidence=assessment.confidence,
            status="disputed",
            valid_from=valid_from,
            valid_to=valid_to,
        )
        db.add(candidate_mem)
        db.flush()

        db.add(
            MemorySource(
                memory_id=candidate_mem.id,
                source_id=source.id,
                evidence_type="conflicting",
                supporting_text=fact.supporting_text or source.original_content[:400],
                extraction_method=extraction_method,
                confidence=fact.confidence,
            )
        )
        db.add(
            MemoryRelationship(
                owner_id=owner_id,
                source_memory_id=candidate_mem.id,
                target_memory_id=target.id,
                relationship_type="CONTRADICTS",
                metadata_={"reason": assessment.reason},
            )
        )

        conflict = Conflict(
            owner_id=owner_id,
            conflict_type=assessment.conflict_type,
            status="unresolved",
            decision="REVIEW",
            suggested_decision=assessment.suggested_resolution,
            confidence=assessment.confidence,
            reason=assessment.reason,
        )
        db.add(conflict)
        db.flush()

        db.add(ConflictMemory(conflict_id=conflict.id, memory_id=target.id, role="existing"))
        db.add(ConflictMemory(conflict_id=conflict.id, memory_id=candidate_mem.id, role="incoming"))

        db.add(
            MemoryEvent(
                owner_id=owner_id,
                memory_id=candidate_mem.id,
                event_type="DISPUTED",
                previous_state=None,
                new_state=_snapshot_memory(candidate_mem),
                reason=assessment.reason,
                source_id=source.id,
            )
        )
        metrics.increment("conflicts_created")
        return DecisionDetail(
            decision="REVIEW",
            memory_id=candidate_mem.id,
            affected_memory_ids=[target.id, candidate_mem.id],
            conflict_id=conflict.id,
            entity=candidate_mem.entity_name,
            attribute=candidate_mem.attribute,
            value=candidate_mem.value,
            context=candidate_mem.context,
            reason=assessment.reason,
            confidence=candidate_mem.confidence,
        )

    # CREATE or COEXIST
    new_mem = Memory(
        owner_id=owner_id,
        entity_id=entity_obj.id,
        conversation_id=conversation_id,
        scope=fact.scope,
        entity_name=entity_obj.name,
        attribute=norm_attr,
        value=fact.value,
        normalized_value=norm_val,
        context=fact.context,
        language=fact.language,
        embedding=embedding,
        confidence=assessment.confidence,
        status="current",
        valid_from=valid_from,
        valid_to=valid_to,
    )
    db.add(new_mem)
    db.flush()

    db.add(
        MemorySource(
            memory_id=new_mem.id,
            source_id=source.id,
            evidence_type="primary",
            supporting_text=fact.supporting_text or source.original_content[:400],
            extraction_method=extraction_method,
            confidence=fact.confidence,
        )
    )

    if decision == "COEXIST" and target is not None:
        db.add(
            MemoryRelationship(
                owner_id=owner_id,
                source_memory_id=new_mem.id,
                target_memory_id=target.id,
                relationship_type="COEXISTS_WITH",
                metadata_={"reason": assessment.reason},
            )
        )

    db.add(
        MemoryEvent(
            owner_id=owner_id,
            memory_id=new_mem.id,
            event_type="COEXISTED" if decision == "COEXIST" else "CREATED",
            previous_state=None,
            new_state=_snapshot_memory(new_mem),
            reason=assessment.reason,
            source_id=source.id,
        )
    )
    metrics.increment("memories_created")
    return DecisionDetail(
        decision="COEXIST" if decision == "COEXIST" else "CREATE",
        memory_id=new_mem.id,
        affected_memory_ids=[new_mem.id] + ([target.id] if decision == "COEXIST" and target else []),
        entity=new_mem.entity_name,
        attribute=new_mem.attribute,
        value=new_mem.value,
        context=new_mem.context,
        reason=assessment.reason,
        confidence=new_mem.confidence,
    )
