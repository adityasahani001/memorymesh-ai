"""Common API response envelopes and pagination schemas."""

from __future__ import annotations

from typing import Optional

from pydantic import BaseModel, Field


class ErrorDetail(BaseModel):
    code: str
    message: str
    details: Optional[dict] = None


class ErrorEnvelope(BaseModel):
    success: bool = False
    api_version: str = "1.0.0"
    error: ErrorDetail


class PaginationMeta(BaseModel):
    total: int
    limit: int
    offset: int
