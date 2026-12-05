"""Conflict inspection and resolution schemas."""

from __future__ import annotations

from datetime import datetime
from typing import Any, Literal, Optional

from pydantic import BaseModel, Field

ConflictResolutionAction = Literal[
    "ACCEPT_NEW",
    "KEEP_EXISTING",
    "COEXIST",
    "DISMISS",
]


class ConflictMemoryItem(BaseModel):
    role: str
    memory: dict[str, Any]


class ConflictOut(BaseModel):
    id: str
    owner_id: str
    conflict_type: str
    status: str
    decision: str
    suggested_decision: str
    confidence: float
    reason: str
    created_at: datetime
    resolved_at: Optional[datetime] = None
    memories: list[ConflictMemoryItem] = Field(default_factory=list)


class ConflictResolveRequest(BaseModel):
    action: ConflictResolutionAction
    reason: str = Field(default="Resolved by user review", min_length=1, max_length=1000)
    context_updates: dict[str, dict[str, Any]] = Field(default_factory=dict)
