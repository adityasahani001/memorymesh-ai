"""Memory, MemorySource, MemoryRelationship, Conflict, ConflictMemory, and MemoryEvent ORM models."""

from __future__ import annotations

from datetime import datetime
from typing import Any, Optional

from sqlalchemy import DateTime, Float, ForeignKey, Index, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base
from app.models.types import JSONType, VectorType, new_id, utc_now


class Memory(Base):
    __tablename__ = "memories"
    __table_args__ = (
        Index("ix_memories_owner_status", "owner_id", "status"),
        Index("ix_memories_owner_entity_attr", "owner_id", "entity_id", "attribute"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    owner_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    entity_id: Mapped[Optional[str]] = mapped_column(
        String(36), ForeignKey("entities.id", ondelete="SET NULL"), nullable=True, index=True
    )
    conversation_id: Mapped[Optional[str]] = mapped_column(
        String(36), ForeignKey("conversations.id", ondelete="SET NULL"), nullable=True
    )
    scope: Mapped[str] = mapped_column(
        String(32), nullable=False, default="entity"
    )  # conversation | user | entity
    entity_name: Mapped[str] = mapped_column(String(200), nullable=False)
    attribute: Mapped[str] = mapped_column(String(120), nullable=False)
    value: Mapped[str] = mapped_column(Text, nullable=False)
    normalized_value: Mapped[str] = mapped_column(Text, nullable=False)
    context: Mapped[dict[str, Any]] = mapped_column(JSONType, nullable=False, default=dict)
    language: Mapped[str] = mapped_column(String(16), nullable=False, default="en")
    embedding: Mapped[Optional[list[float]]] = mapped_column(VectorType(768), nullable=True)
    confidence: Mapped[float] = mapped_column(Float, nullable=False, default=0.8)
    status: Mapped[str] = mapped_column(
        String(32), nullable=False, default="current"
    )  # current | historical | disputed | superseded | archived
    valid_from: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    valid_to: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_now
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_now, onupdate=utc_now
    )
    superseded_by: Mapped[Optional[str]] = mapped_column(
        String(36), ForeignKey("memories.id", ondelete="SET NULL"), nullable=True
    )


class MemorySource(Base):
    __tablename__ = "memory_sources"

    memory_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("memories.id", ondelete="CASCADE"), primary_key=True
    )
    source_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("sources.id", ondelete="CASCADE"), primary_key=True
    )
    evidence_type: Mapped[str] = mapped_column(
        String(32), nullable=False, default="primary"
    )  # primary | corroborating | conflicting
    supporting_text: Mapped[str] = mapped_column(Text, nullable=False, default="")
    extraction_method: Mapped[str] = mapped_column(String(120), nullable=False, default="llm")
    confidence: Mapped[float] = mapped_column(Float, nullable=False, default=0.8)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_now
    )


class MemoryRelationship(Base):
    __tablename__ = "memory_relationships"
    __table_args__ = (
        Index("ix_mem_rel_source", "source_memory_id"),
        Index("ix_mem_rel_target", "target_memory_id"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    owner_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    source_memory_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("memories.id", ondelete="CASCADE"), nullable=False
    )
    target_memory_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("memories.id", ondelete="CASCADE"), nullable=False
    )
    relationship_type: Mapped[str] = mapped_column(
        String(48), nullable=False
    )  # SUPERSEDES | CONTRADICTS | SUPPORTS | DERIVED_FROM | DEPENDS_ON | RELATED_TO | COEXISTS_WITH
    metadata_: Mapped[dict[str, Any]] = mapped_column(
        "metadata", JSONType, nullable=False, default=dict
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_now
    )


class Conflict(Base):
    __tablename__ = "conflicts"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    owner_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    conflict_type: Mapped[str] = mapped_column(
        String(64), nullable=False
    )  # direct_contradiction | temporal_update | source_disagreement | ambiguous
    status: Mapped[str] = mapped_column(
        String(32), nullable=False, default="unresolved"
    )  # unresolved | resolved | escalated | dismissed
    decision: Mapped[str] = mapped_column(
        String(32), nullable=False, default="REVIEW"
    )  # UPDATE | COEXIST | REVIEW | REJECT | KEEP_EXISTING | ACCEPT_NEW
    suggested_decision: Mapped[str] = mapped_column(String(32), nullable=False, default="REVIEW")
    confidence: Mapped[float] = mapped_column(Float, nullable=False, default=0.5)
    reason: Mapped[str] = mapped_column(Text, nullable=False, default="")
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_now
    )
    resolved_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)


class ConflictMemory(Base):
    __tablename__ = "conflict_memories"

    conflict_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("conflicts.id", ondelete="CASCADE"), primary_key=True
    )
    memory_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("memories.id", ondelete="CASCADE"), primary_key=True
    )
    role: Mapped[str] = mapped_column(
        String(32), nullable=False, default="candidate"
    )  # existing | incoming | candidate


class MemoryEvent(Base):
    __tablename__ = "memory_events"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    owner_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    memory_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("memories.id", ondelete="CASCADE"), nullable=False, index=True
    )
    event_type: Mapped[str] = mapped_column(
        String(48), nullable=False
    )  # CREATED | UPDATED | SUPERSEDED | COEXISTED | MERGED | DISPUTED | RESOLVED | ARCHIVED
    previous_state: Mapped[Optional[dict[str, Any]]] = mapped_column(JSONType, nullable=True)
    new_state: Mapped[Optional[dict[str, Any]]] = mapped_column(JSONType, nullable=True)
    reason: Mapped[str] = mapped_column(Text, nullable=False, default="")
    source_id: Mapped[Optional[str]] = mapped_column(
        String(36), ForeignKey("sources.id", ondelete="SET NULL"), nullable=True
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_now
    )
