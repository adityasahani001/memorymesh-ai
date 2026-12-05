"""Memory CRUD, Entity management, Query, Graph, Conflicts, Timeline, Sources, Settings, Dashboard, and Evaluation endpoints."""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, get_provider
from app.core.database import get_db
from app.models.entity import Entity
from app.models.memory import Memory, MemoryEvent, MemorySource
from app.models.source import Source
from app.models.user import User
from app.providers.base import LLMProvider
from app.schemas.memory import EntityCreate, EntityOut, MemoryOut, MemoryUpdate
from app.services.embedding_service import embedding_service
from app.services.matcher_service import normalize_identifier
from app.services.retrieval_service import serialize_memory_with_sources

router = APIRouter(tags=["Memories & Entities"])


@router.get("/memories", response_model=list[MemoryOut])
def list_memories(
    search: Optional[str] = Query(default=None),
    status_filter: Optional[str] = Query(default=None, alias="status"),
    scope: Optional[str] = Query(default=None),
    entity_name: Optional[str] = Query(default=None),
    language: Optional[str] = Query(default=None),
    sort_by: str = Query(default="updated_at"),
    sort_dir: str = Query(default="desc"),
    limit: int = Query(default=200, ge=1, le=1000),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[MemoryOut]:
    stmt = select(Memory).where(Memory.owner_id == current_user.id)
    if status_filter and status_filter != "all":
        stmt = stmt.where(Memory.status == status_filter)
    if scope and scope != "all":
        stmt = stmt.where(Memory.scope == scope)
    if entity_name:
        stmt = stmt.where(Memory.entity_name.ilike(f"%{entity_name}%"))
    if language:
        stmt = stmt.where(Memory.language == language)
    if search:
        pattern = f"%{search}%"
        stmt = stmt.where(
            or_(
                Memory.entity_name.ilike(pattern),
                Memory.attribute.ilike(pattern),
                Memory.value.ilike(pattern),
            )
        )

    order_col = getattr(Memory, sort_by, Memory.updated_at)
    stmt = stmt.order_by(order_col.asc() if sort_dir == "asc" else order_col.desc())
    rows = db.scalars(stmt.offset(offset).limit(limit)).all()

    superseded_ids = {m.superseded_by for m in rows if m.superseded_by}
    superseded_map: dict[str, str] = {}
    if superseded_ids:
        sup_rows = db.execute(
            select(Memory.id, Memory.value).where(
                Memory.owner_id == current_user.id,
                Memory.id.in_(superseded_ids),
            )
        ).all()
        superseded_map = {row.id: row.value for row in sup_rows}

    reason_map: dict[str, str] = {}
    priority_reasons: set[str] = set()
    mem_ids = [m.id for m in rows]
    if mem_ids:
        ev_rows = db.execute(
            select(MemoryEvent.memory_id, MemoryEvent.event_type, MemoryEvent.reason)
            .where(
                MemoryEvent.owner_id == current_user.id,
                MemoryEvent.memory_id.in_(mem_ids),
            )
            .order_by(MemoryEvent.created_at.desc())
        ).all()
        for ev in ev_rows:
            if not ev.reason:
                continue
            if ev.event_type in ("SUPERSEDED", "DISPUTED") and ev.memory_id not in priority_reasons:
                reason_map[ev.memory_id] = ev.reason
                priority_reasons.add(ev.memory_id)
            elif ev.memory_id not in reason_map:
                reason_map[ev.memory_id] = ev.reason

    result: list[MemoryOut] = []
    for m in rows:
        payload = serialize_memory_with_sources(db, m)
        if m.superseded_by and m.superseded_by in superseded_map:
            payload["superseded_by_value"] = superseded_map[m.superseded_by]
        if m.id in reason_map:
            payload["preservation_reason"] = reason_map[m.id]
        result.append(MemoryOut.model_validate(payload))
    return result


@router.get("/memories/{memory_id}", response_model=MemoryOut)
def get_memory(
    memory_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> MemoryOut:
    mem = db.scalar(
        select(Memory).where(Memory.id == memory_id, Memory.owner_id == current_user.id)
    )
    if mem is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Memory not found.")
    return MemoryOut.model_validate(serialize_memory_with_sources(db, mem))


@router.patch("/memories/{memory_id}", response_model=MemoryOut)
def update_memory(
    memory_id: str,
    payload: MemoryUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> MemoryOut:
    mem = db.scalar(
        select(Memory).where(Memory.id == memory_id, Memory.owner_id == current_user.id)
    )
    if mem is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Memory not found.")

    prev = {"value": mem.value, "status": mem.status, "context": mem.context, "confidence": mem.confidence}
    if payload.value is not None:
        mem.value = payload.value
        mem.normalized_value = payload.value.strip().lower()
        mem.embedding = embedding_service.embed_passage(f"{mem.entity_name} {mem.attribute} {mem.value}")
    if payload.context is not None:
        mem.context = payload.context
    if payload.status is not None:
        mem.status = payload.status
    if payload.confidence is not None:
        mem.confidence = payload.confidence
    mem.updated_at = datetime.now(timezone.utc)

    db.add(
        MemoryEvent(
            owner_id=current_user.id,
            memory_id=mem.id,
            event_type="UPDATED",
            previous_state=prev,
            new_state={"value": mem.value, "status": mem.status, "context": mem.context, "confidence": mem.confidence},
            reason=payload.reason,
        )
    )
    db.commit()
    db.refresh(mem)
    return MemoryOut.model_validate(serialize_memory_with_sources(db, mem))


@router.delete("/memories/{memory_id}")
def delete_memory(
    memory_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict:
    mem = db.scalar(
        select(Memory).where(Memory.id == memory_id, Memory.owner_id == current_user.id)
    )
    if mem is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Memory not found.")
    db.delete(mem)
    db.commit()
    return {"success": True, "deleted_id": memory_id}


@router.post("/entities", response_model=EntityOut, status_code=201)
def create_entity(
    payload: EntityCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> EntityOut:
    norm = normalize_identifier(payload.name)
    existing = db.scalar(
        select(Entity).where(Entity.owner_id == current_user.id, Entity.normalized_name == norm)
    )
    if existing:
        return EntityOut(
            id=existing.id,
            owner_id=existing.owner_id,
            entity_type=existing.entity_type,
            name=existing.name,
            normalized_name=existing.normalized_name,
            metadata=existing.metadata_ or {},
            created_at=existing.created_at,
        )
    entity = Entity(
        owner_id=current_user.id,
        entity_type=payload.entity_type,
        name=payload.name.strip(),
        normalized_name=norm,
        metadata_=payload.metadata,
    )
    db.add(entity)
    db.commit()
    db.refresh(entity)
    return EntityOut(
        id=entity.id,
        owner_id=entity.owner_id,
        entity_type=entity.entity_type,
        name=entity.name,
        normalized_name=entity.normalized_name,
        metadata=entity.metadata_ or {},
        created_at=entity.created_at,
    )


@router.get("/entities", response_model=list[EntityOut])
def list_entities(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[EntityOut]:
    rows = db.scalars(
        select(Entity).where(Entity.owner_id == current_user.id).order_by(Entity.name.asc())
    ).all()
    return [
        EntityOut(
            id=e.id,
            owner_id=e.owner_id,
            entity_type=e.entity_type,
            name=e.name,
            normalized_name=e.normalized_name,
            metadata=e.metadata_ or {},
            created_at=e.created_at,
        )
        for e in rows
    ]
