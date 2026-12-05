"""Authentication, user profile, and preferences schemas."""

from __future__ import annotations

from datetime import datetime
from typing import Any, Optional

from pydantic import BaseModel, EmailStr, Field


class RegisterRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    name: str = Field(min_length=1, max_length=120)
    preferred_language: str = Field(default="en", max_length=16)


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)


class UserProfile(BaseModel):
    id: str
    email: EmailStr
    name: str
    role: str
    preferred_language: str
    created_at: datetime

    model_config = {"from_attributes": True}


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserProfile


class UserPreferencesOut(BaseModel):
    preferred_language: str
    memory_settings: dict[str, Any]
    retention_settings: dict[str, Any]
    updated_at: datetime


class UserPreferencesUpdate(BaseModel):
    preferred_language: Optional[str] = Field(default=None, max_length=16)
    memory_settings: Optional[dict[str, Any]] = None
    retention_settings: Optional[dict[str, Any]] = None
    name: Optional[str] = Field(default=None, min_length=1, max_length=120)
