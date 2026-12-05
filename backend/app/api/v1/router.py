"""Versioned /api/v1 router registration."""

from __future__ import annotations

from fastapi import APIRouter

from app.api.v1 import (
    auth,
    conversations,
    ingestion,
    intelligence,
    memories,
    messages,
    query,
    system,
)

api_v1_router = APIRouter(prefix="/api/v1")


@api_v1_router.get("/health", tags=["Health"])
def v1_health() -> dict:
    return {"status": "ok", "service": "MemoryMesh", "api_version": "1.0.0"}


api_v1_router.include_router(auth.router)
api_v1_router.include_router(conversations.router)
api_v1_router.include_router(messages.router)
api_v1_router.include_router(ingestion.router)
api_v1_router.include_router(memories.router)
api_v1_router.include_router(query.router)
api_v1_router.include_router(intelligence.router)
api_v1_router.include_router(system.router)
