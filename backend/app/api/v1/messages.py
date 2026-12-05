"""Conversation message endpoints connecting chat history to memory ingestion & retrieval."""

from __future__ import annotations

from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, get_provider
from app.core.database import get_db
from app.models.conversation import Conversation, Message
from app.models.user import User
from app.providers.base import LLMProvider
from app.schemas.conversation import ChatTurnResponse, MessageCreate, MessageOut
from app.schemas.query import QueryRequest
from app.services.ingestion_service import ingest_content
from app.services.language_service import detect_language
from app.services.retrieval_service import query_memories

router = APIRouter(prefix="/conversations/{conversation_id}/messages", tags=["Messages"])


def _get_owned_conversation(db: Session, conversation_id: str, user_id: str) -> Conversation:
    conv = db.scalar(
        select(Conversation).where(
            Conversation.id == conversation_id,
            Conversation.user_id == user_id,
        )
    )
    if conv is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Conversation not found.")
    return conv


@router.get("", response_model=list[MessageOut])
def list_messages(
    conversation_id: str,
    limit: int = Query(default=100, ge=1, le=500),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[MessageOut]:
    _get_owned_conversation(db, conversation_id, current_user.id)
    rows = db.scalars(
        select(Message)
        .where(Message.conversation_id == conversation_id)
        .order_by(Message.created_at.asc())
        .offset(offset)
        .limit(limit)
    ).all()
    return [MessageOut.model_validate(m) for m in rows]


@router.post("", response_model=ChatTurnResponse, status_code=201)
def send_message(
    conversation_id: str,
    payload: MessageCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
    provider: LLMProvider = Depends(get_provider),
) -> ChatTurnResponse:
    conv = _get_owned_conversation(db, conversation_id, current_user.id)
    detected_lang = detect_language(payload.content, payload.language)

    extracted_decisions: list[dict] = []
    source_id: str | None = None
    proc_status = "completed"

    if payload.extract_memories:
        ingest_res = ingest_content(
            db=db,
            owner_id=current_user.id,
            content=payload.content,
            provider=provider,
            source_type=payload.source_type,
            language_hint=detected_lang,
            conversation_id=conv.id,
            attachment_id=payload.attachment_id,
            content_reference=f"conversation://{conv.id}",
        )
        source_id = ingest_res.source_id
        proc_status = ingest_res.processing_status
        extracted_decisions = [d.model_dump() for d in ingest_res.decisions]

    user_msg = Message(
        conversation_id=conv.id,
        sender="user",
        content=payload.content,
        language=detected_lang,
        message_type=payload.message_type,
        source_id=source_id,
        attachment_id=payload.attachment_id,
        processing_status=proc_status,
    )
    db.add(user_msg)

    # Auto-title new conversations from the first meaningful user message
    if conv.title == "New Conversation":
        conv.title = payload.content.strip()[:60] + ("..." if len(payload.content.strip()) > 60 else "")
    conv.updated_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(user_msg)

    # Query memory engine to construct grounded assistant response
    qr = query_memories(
        db=db,
        user_id=current_user.id,
        request=QueryRequest(
            query=payload.content,
            target_language=detected_lang,
            conversation_id=conv.id,
        ),
        provider=provider,
        user_preferred_language=current_user.preferred_language,
    )

    if extracted_decisions and qr.retrieval_status == "not_found":
        summary_parts = [f"{d['decision']}: {d['entity']} -> {d['value']}" for d in extracted_decisions]
        assistant_text = "MemoryMesh processed your update: " + "; ".join(summary_parts) + "."
    elif extracted_decisions:
        summary_parts = [f"{d['decision']} ({d['entity']}.{d['attribute']}={d['value']})" for d in extracted_decisions]
        assistant_text = f"{qr.answer.text}\n\n[Memory Engine: {', '.join(summary_parts)}]"
    else:
        assistant_text = qr.answer.text

    assistant_msg = Message(
        conversation_id=conv.id,
        sender="assistant",
        content=assistant_text,
        language=qr.answer.language,
        message_type="text",
        processing_status="completed",
    )
    db.add(assistant_msg)
    conv.updated_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(assistant_msg)

    return ChatTurnResponse(
        user_message=MessageOut.model_validate(user_msg),
        assistant_message=MessageOut.model_validate(assistant_msg),
        extracted_decisions=extracted_decisions,
        query_response=qr.model_dump(),
    )
