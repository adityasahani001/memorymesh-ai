"""Memory Graph, Conflicts, Timeline, and Sources endpoints."""

from __future__ import annotations

from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.database import get_db
from app.models.memory import Conflict, Memory, MemoryEvent, MemorySource
from app.models.source import Source
from app.models.user import User
from app.schemas.conflict import ConflictOut, ConflictResolveRequest
from app.schemas.graph import MemoryGraphResponse, SourceOut, TimelineEntry, TimelineResponse
from app.services.conflict_resolution_service import resolve_conflict, serialize_conflict
from app.services.graph_service import build_memory_graph

router = APIRouter(tags=["Intelligence & Provenance"])


@router.get("/graph", response_model=MemoryGraphResponse)
def get_graph(
    status_filter: Optional[str] = Query(default="all", alias="status"),
    entity_id: Optional[str] = Query(default=None),
    include_sources: bool = Query(default=True),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> MemoryGraphResponse:
    return build_memory_graph(
        db=db,
        owner_id=current_user.id,
        status_filter=status_filter,
        entity_id=entity_id,
        include_sources=include_sources,
    )


@router.get("/conflicts", response_model=list[ConflictOut])
def list_conflicts(
    status_filter: Optional[str] = Query(default=None, alias="status"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[ConflictOut]:
    stmt = select(Conflict).where(Conflict.owner_id == current_user.id)
    if status_filter and status_filter != "all":
        stmt = stmt.where(Conflict.status == status_filter)
    rows = db.scalars(stmt.order_by(Conflict.created_at.desc())).all()
    return [serialize_conflict(db, c) for c in rows]


@router.get("/conflicts/{conflict_id}", response_model=ConflictOut)
def get_conflict(
    conflict_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> ConflictOut:
    conf = db.scalar(
        select(Conflict).where(Conflict.id == conflict_id, Conflict.owner_id == current_user.id)
    )
    if conf is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Conflict not found.")
    return serialize_conflict(db, conf)


@router.post("/conflicts/{conflict_id}/resolve", response_model=ConflictOut)
def resolve_conflict_endpoint(
    conflict_id: str,
    payload: ConflictResolveRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> ConflictOut:
    return resolve_conflict(db, current_user.id, conflict_id, payload)


@router.get("/timeline", response_model=TimelineResponse)
def get_timeline(
    entity_name: Optional[str] = Query(default=None),
    limit: int = Query(default=100, ge=1, le=500),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> TimelineResponse:
    stmt = (
        select(MemoryEvent, Memory)
        .join(Memory, Memory.id == MemoryEvent.memory_id)
        .where(MemoryEvent.owner_id == current_user.id)
    )
    if entity_name:
        stmt = stmt.where(Memory.entity_name.ilike(f"%{entity_name}%"))
    rows = db.execute(
        stmt.order_by(MemoryEvent.created_at.desc()).offset(offset).limit(limit)
    ).all()

    items = [
        TimelineEntry(
            id=ev.id,
            memory_id=mem.id,
            entity_name=mem.entity_name,
            attribute=mem.attribute,
            value=mem.value,
            context=mem.context,
            status=mem.status,
            event_type=ev.event_type,
            reason=ev.reason,
            source_id=ev.source_id,
            valid_from=mem.valid_from,
            valid_to=mem.valid_to,
            created_at=ev.created_at,
            previous_state=ev.previous_state,
            new_state=ev.new_state,
        )
        for ev, mem in rows
    ]
    return TimelineResponse(items=items, total=len(items))


@router.get("/sources", response_model=list[SourceOut])
def list_sources(
    limit: int = Query(default=100, ge=1, le=500),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[SourceOut]:
    rows = db.scalars(
        select(Source)
        .where(Source.owner_id == current_user.id)
        .order_by(Source.created_at.desc())
        .offset(offset)
        .limit(limit)
    ).all()
    return [_serialize_source(db, s) for s in rows]


@router.get("/sources/{source_id}", response_model=SourceOut)
def get_source(
    source_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> SourceOut:
    src = db.scalar(
        select(Source).where(Source.id == source_id, Source.owner_id == current_user.id)
    )
    if src is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Source not found.")
    return _serialize_source(db, src)


def _serialize_source(db: Session, src: Source) -> SourceOut:
    links = db.execute(
        select(MemorySource, Memory)
        .join(Memory, Memory.id == MemorySource.memory_id)
        .where(MemorySource.source_id == src.id)
    ).all()
    linked = [
        {
            "memory_id": mem.id,
            "entity_name": mem.entity_name,
            "attribute": mem.attribute,
            "value": mem.value,
            "status": mem.status,
            "evidence_type": link.evidence_type,
        }
        for link, mem in links
    ]
    return SourceOut(
        id=src.id,
        owner_id=src.owner_id,
        conversation_id=src.conversation_id,
        attachment_id=src.attachment_id,
        source_type=src.source_type,
        reliability_score=src.reliability_score,
        original_content=src.original_content,
        original_content_reference=src.original_content_reference,
        original_language=src.original_language,
        processing_status=src.processing_status,
        error_message=src.error_message,
        metadata=src.metadata_ or {},
        created_at=src.created_at,
        linked_memories=linked,
    )
