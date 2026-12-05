"""Structured fact extraction, memory CRUD, ingestion, and entity schemas."""

from __future__ import annotations

from datetime import datetime
from typing import Any, Literal, Optional

from pydantic import BaseModel, Field

MemoryStatus = Literal["current", "historical", "disputed", "superseded", "archived"]
MemoryScope = Literal["conversation", "user", "entity"]
LifecycleDecision = Literal[
    "CREATE", "UPDATE", "COEXIST", "REJECT", "REVIEW", "MERGE", "IGNORE_DUPLICATE"
]


class ExtractedRelationship(BaseModel):
    target_entity: str
    relationship_type: str


class ExtractedFact(BaseModel):
    entity: str = Field(min_length=1, max_length=200)
    entity_type: str = Field(default="general", max_length=64)
    attribute: str = Field(min_length=1, max_length=120)
    value: str = Field(min_length=1, max_length=2000)
    normalized_value: Optional[str] = None
    context: dict[str, Any] = Field(default_factory=dict)
    scope: MemoryScope = "entity"
    event_type: str = "statement"
    valid_from: Optional[str] = None
    valid_to: Optional[str] = None
    confidence: float = Field(default=0.85, ge=0.0, le=1.0)
    language: str = "en"
    uncertainty: Optional[str] = None
    supporting_text: str = ""
    relationships: list[ExtractedRelationship] = Field(default_factory=list)


class FactExtractionBatch(BaseModel):
    should_store_memory: bool = True
    facts: list[ExtractedFact] = Field(default_factory=list)
    reasoning: str = ""


class IngestRequest(BaseModel):
    content: str = Field(min_length=1, max_length=250000)
    source_type: str = Field(default="api_event", max_length=64)
    reliability_score: Optional[float] = Field(default=None, ge=0.0, le=1.0)
    entity_id: Optional[str] = None
    conversation_id: Optional[str] = None
    language: Optional[str] = Field(default=None, max_length=16)
    scope: MemoryScope = "entity"
    context_hint: dict[str, Any] = Field(default_factory=dict)
    metadata: dict[str, Any] = Field(default_factory=dict)
    event_timestamp: Optional[datetime] = None


class DecisionDetail(BaseModel):
    decision: LifecycleDecision
    memory_id: Optional[str] = None
    affected_memory_ids: list[str] = Field(default_factory=list)
    conflict_id: Optional[str] = None
    entity: str
    attribute: str
    value: str
    context: dict[str, Any] = Field(default_factory=dict)
    reason: str
    confidence: float


class IngestResponse(BaseModel):
    success: bool = True
    source_id: str
    detected_language: str
    processing_status: str
    decisions: list[DecisionDetail] = Field(default_factory=list)
    memories_created: int = 0
    memories_updated: int = 0
    conflicts_created: int = 0


class MemorySourceSummary(BaseModel):
    source_id: str
    source_type: str
    reliability_score: float
    evidence_type: str
    supporting_text: str
    extraction_method: str
    original_language: str
    created_at: datetime


class MemoryOut(BaseModel):
    id: str
    owner_id: str
    entity_id: Optional[str] = None
    conversation_id: Optional[str] = None
    scope: str
    entity_name: str
    attribute: str
    value: str
    normalized_value: str
    context: dict[str, Any]
    language: str
    confidence: float
    status: str
    valid_from: Optional[datetime] = None
    valid_to: Optional[datetime] = None
    created_at: datetime
    updated_at: datetime
    superseded_by: Optional[str] = None
    superseded_by_value: Optional[str] = None
    preservation_reason: Optional[str] = None
    sources: list[MemorySourceSummary] = Field(default_factory=list)

    model_config = {"from_attributes": True}


class MemoryUpdate(BaseModel):
    value: Optional[str] = Field(default=None, min_length=1, max_length=2000)
    context: Optional[dict[str, Any]] = None
    status: Optional[MemoryStatus] = None
    confidence: Optional[float] = Field(default=None, ge=0.0, le=1.0)
    reason: str = Field(default="Manual user update", max_length=500)


class EntityCreate(BaseModel):
    name: str = Field(min_length=1, max_length=200)
    entity_type: str = Field(default="general", max_length=64)
    metadata: dict[str, Any] = Field(default_factory=dict)


class EntityOut(BaseModel):
    id: str
    owner_id: str
    entity_type: str
    name: str
    normalized_name: str
    metadata: dict[str, Any]
    created_at: datetime
