"""Human-in-the-loop Conflict Resolution service."""

from __future__ import annotations

from datetime import datetime, timezone

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.memory import Conflict, ConflictMemory, Memory, MemoryEvent, MemoryRelationship
from app.schemas.conflict import ConflictOut, ConflictResolveRequest
from app.services.retrieval_service import serialize_memory_with_sources


def serialize_conflict(db: Session, conflict: Conflict) -> ConflictOut:
    rows = db.execute(
        select(ConflictMemory, Memory)
        .join(Memory, Memory.id == ConflictMemory.memory_id)
        .where(ConflictMemory.conflict_id == conflict.id)
    ).all()
    return ConflictOut(
        id=conflict.id,
        owner_id=conflict.owner_id,
        conflict_type=conflict.conflict_type,
        status=conflict.status,
        decision=conflict.decision,
        suggested_decision=conflict.suggested_decision,
        confidence=conflict.confidence,
        reason=conflict.reason,
        created_at=conflict.created_at,
        resolved_at=conflict.resolved_at,
        memories=[
            {"role": cm.role, "memory": serialize_memory_with_sources(db, mem)}
            for cm, mem in rows
        ],
    )


def resolve_conflict(
    db: Session,
    owner_id: str,
    conflict_id: str,
    payload: ConflictResolveRequest,
) -> ConflictOut:
    conflict = db.scalar(
        select(Conflict).where(Conflict.id == conflict_id, Conflict.owner_id == owner_id)
    )
    if conflict is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Conflict not found.")

    rows = db.execute(
        select(ConflictMemory, Memory)
        .join(Memory, Memory.id == ConflictMemory.memory_id)
        .where(ConflictMemory.conflict_id == conflict.id)
    ).all()
    existing_mem = next((m for cm, m in rows if cm.role == "existing"), None)
    incoming_mem = next((m for cm, m in rows if cm.role == "incoming"), None)
    now = datetime.now(timezone.utc)

    if payload.action == "ACCEPT_NEW" and existing_mem and incoming_mem:
        existing_mem.status = "historical"
        existing_mem.valid_to = now
        existing_mem.superseded_by = incoming_mem.id
        existing_mem.updated_at = now

        incoming_mem.status = "current"
        if incoming_mem.valid_from is None:
            incoming_mem.valid_from = now
        incoming_mem.updated_at = now

        db.add(
            MemoryRelationship(
                owner_id=owner_id,
                source_memory_id=incoming_mem.id,
                target_memory_id=existing_mem.id,
                relationship_type="SUPERSEDES",
                metadata_={"resolved_conflict_id": conflict.id, "reason": payload.reason},
            )
        )
        db.add(
            MemoryEvent(
                owner_id=owner_id,
                memory_id=incoming_mem.id,
                event_type="RESOLVED",
                new_state={"status": "current", "action": "ACCEPT_NEW"},
                reason=payload.reason,
            )
        )
        conflict.decision = "ACCEPT_NEW"
        conflict.status = "resolved"

    elif payload.action == "KEEP_EXISTING" and existing_mem and incoming_mem:
        incoming_mem.status = "archived"
        incoming_mem.updated_at = now
        existing_mem.status = "current"
        existing_mem.updated_at = now

        db.add(
            MemoryEvent(
                owner_id=owner_id,
                memory_id=incoming_mem.id,
                event_type="RESOLVED",
                new_state={"status": "archived", "action": "KEEP_EXISTING"},
                reason=payload.reason,
            )
        )
        conflict.decision = "KEEP_EXISTING"
        conflict.status = "resolved"

    elif payload.action == "COEXIST" and existing_mem and incoming_mem:
        if existing_mem.id in payload.context_updates:
            existing_mem.context = payload.context_updates[existing_mem.id]
        if incoming_mem.id in payload.context_updates:
            incoming_mem.context = payload.context_updates[incoming_mem.id]
        existing_mem.status = "current"
        incoming_mem.status = "current"
        existing_mem.updated_at = now
        incoming_mem.updated_at = now

        db.add(
            MemoryRelationship(
                owner_id=owner_id,
                source_memory_id=incoming_mem.id,
                target_memory_id=existing_mem.id,
                relationship_type="COEXISTS_WITH",
                metadata_={"resolved_conflict_id": conflict.id, "reason": payload.reason},
            )
        )
        db.add(
            MemoryEvent(
                owner_id=owner_id,
                memory_id=incoming_mem.id,
                event_type="COEXISTED",
                new_state={"status": "current", "action": "COEXIST"},
                reason=payload.reason,
            )
        )
        conflict.decision = "COEXIST"
        conflict.status = "resolved"

    else:  # DISMISS
        if incoming_mem and incoming_mem.status == "disputed":
            incoming_mem.status = "archived"
        conflict.decision = "DISMISS"
        conflict.status = "dismissed"

    conflict.reason = f"{conflict.reason} | Resolution: {payload.reason}"
    conflict.resolved_at = now
    db.commit()
    db.refresh(conflict)
    return serialize_conflict(db, conflict)
