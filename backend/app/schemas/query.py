"""Standardized versioned Query API schemas (Section 9)."""

from __future__ import annotations

from typing import Any, Literal, Optional

from pydantic import BaseModel, Field

TemporalScope = Literal["current", "historical", "all", "point_in_time"]
RetrievalStatus = Literal["found", "not_found", "partial", "conflict_unresolved"]


class QueryRequest(BaseModel):
    query: str = Field(min_length=1, max_length=4000)
    entity_name: Optional[str] = None
    context_filter: dict[str, Any] = Field(default_factory=dict)
    temporal_scope: Optional[TemporalScope] = None
    target_language: Optional[str] = Field(default=None, max_length=16)
    conversation_id: Optional[str] = None
    include_historical: bool = True


class AnswerPayload(BaseModel):
    text: str
    confidence: float = Field(ge=0.0, le=1.0)
    language: str = "en"
    explanation: str = ""


class QueryResponse(BaseModel):
    success: bool = True
    schema_version: str = "1.0.0"
    query_id: str
    user_id: str
    answer: AnswerPayload
    memories: list[dict[str, Any]] = Field(default_factory=list)
    historical_memories: list[dict[str, Any]] = Field(default_factory=list)
    conflicts: list[dict[str, Any]] = Field(default_factory=list)
    sources: list[dict[str, Any]] = Field(default_factory=list)
    temporal_scope: TemporalScope = "current"
    retrieval_status: RetrievalStatus = "found"
