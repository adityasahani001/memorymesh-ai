"""Context-aware standardized query endpoint."""

from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, get_provider
from app.core.database import get_db
from app.models.user import User
from app.providers.base import LLMProvider
from app.schemas.query import QueryRequest, QueryResponse
from app.services.retrieval_service import query_memories

router = APIRouter(tags=["Query"])


@router.post("/query", response_model=QueryResponse)
def execute_query(
    payload: QueryRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
    provider: LLMProvider = Depends(get_provider),
) -> QueryResponse:
    return query_memories(
        db=db,
        user_id=current_user.id,
        request=payload,
        provider=provider,
        user_preferred_language=current_user.preferred_language,
    )
