"""User registration, authentication, preferences, and account deletion service."""

from __future__ import annotations

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.security import create_access_token, hash_password, verify_password
from app.models.user import User, UserPreference
from app.schemas.auth import (
    LoginRequest,
    RegisterRequest,
    TokenResponse,
    UserPreferencesUpdate,
    UserProfile,
)


def register_user(db: Session, payload: RegisterRequest) -> TokenResponse:
    existing = db.scalar(select(User).where(User.email == payload.email.lower().strip()))
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists.",
        )

    user = User(
        email=payload.email.lower().strip(),
        password_hash=hash_password(payload.password),
        name=payload.name.strip(),
        role="user",
        preferred_language=payload.preferred_language,
    )
    db.add(user)
    db.flush()

    prefs = UserPreference(
        user_id=user.id,
        preferred_language=payload.preferred_language,
    )
    db.add(prefs)
    db.commit()
    db.refresh(user)

    token = create_access_token(subject=user.id, role=user.role)
    return TokenResponse(access_token=token, user=UserProfile.model_validate(user))


def authenticate_user(db: Session, payload: LoginRequest) -> TokenResponse:
    user = db.scalar(select(User).where(User.email == payload.email.lower().strip()))
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )
    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="User account is disabled.",
        )
    token = create_access_token(subject=user.id, role=user.role)
    return TokenResponse(access_token=token, user=UserProfile.model_validate(user))


def get_or_create_preferences(db: Session, user: User) -> UserPreference:
    prefs = db.scalar(select(UserPreference).where(UserPreference.user_id == user.id))
    if prefs is None:
        prefs = UserPreference(
            user_id=user.id,
            preferred_language=user.preferred_language,
        )
        db.add(prefs)
        db.commit()
        db.refresh(prefs)
    return prefs


def update_user_preferences(
    db: Session, user: User, payload: UserPreferencesUpdate
) -> UserPreference:
    prefs = get_or_create_preferences(db, user)
    if payload.preferred_language is not None:
        user.preferred_language = payload.preferred_language
        prefs.preferred_language = payload.preferred_language
    if payload.name is not None:
        user.name = payload.name.strip()
    if payload.memory_settings is not None:
        merged = dict(prefs.memory_settings or {})
        merged.update(payload.memory_settings)
        prefs.memory_settings = merged
    if payload.retention_settings is not None:
        merged_ret = dict(prefs.retention_settings or {})
        merged_ret.update(payload.retention_settings)
        prefs.retention_settings = merged_ret
    db.commit()
    db.refresh(prefs)
    return prefs
