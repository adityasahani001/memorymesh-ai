"""Multimodal ingestion endpoints: JSON/API events, file uploads (PDF/DOCX/TXT), and audio transcription."""

from __future__ import annotations

from typing import Optional

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, get_provider
from app.core.database import get_db
from app.models.conversation import Attachment
from app.models.source import Source
from app.models.user import User
from app.providers.base import LLMProvider
from app.schemas.memory import IngestRequest, IngestResponse
from app.services.auth_service import get_or_create_preferences
from app.services.document_service import extract_text_from_file
from app.services.ingestion_service import ingest_content, retry_failed_source
from app.services.storage_service import delete_stored_file, save_user_upload

router = APIRouter(tags=["Ingestion"])


@router.post("/memories/ingest", response_model=IngestResponse, status_code=201)
def ingest_memory_event(
    payload: IngestRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
    provider: LLMProvider = Depends(get_provider),
) -> IngestResponse:
    return ingest_content(
        db=db,
        owner_id=current_user.id,
        content=payload.content,
        provider=provider,
        source_type=payload.source_type,
        reliability_score=payload.reliability_score,
        language_hint=payload.language,
        conversation_id=payload.conversation_id,
        context_hint=payload.context_hint,
        metadata=payload.metadata,
        event_timestamp=payload.event_timestamp,
        default_scope=payload.scope,
    )


@router.post("/memories/sources/{source_id}/retry", response_model=IngestResponse)
def retry_source_ingestion(
    source_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
    provider: LLMProvider = Depends(get_provider),
) -> IngestResponse:
    source = db.scalar(
        select(Source).where(Source.id == source_id, Source.owner_id == current_user.id)
    )
    if source is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Source not found.")
    return retry_failed_source(db, source, provider)


@router.post("/files/upload")
async def upload_file(
    file: UploadFile = File(...),
    source_type: str = Form(default="document"),
    conversation_id: Optional[str] = Form(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
    provider: LLMProvider = Depends(get_provider),
) -> dict:
    safe_name, ext, size_bytes, storage_path = await save_user_upload(current_user.id, file)

    attachment = Attachment(
        user_id=current_user.id,
        file_name=safe_name,
        file_type=file.content_type or ext,
        file_size_bytes=size_bytes,
        storage_path=storage_path,
        processing_status="uploaded",
    )
    db.add(attachment)
    db.commit()
    db.refresh(attachment)

    extracted_text = extract_text_from_file(storage_path, ext)
    if not extracted_text:
        attachment.processing_status = "stored_unparsed"
        db.commit()
        return {
            "success": True,
            "attachment_id": attachment.id,
            "file_name": safe_name,
            "extracted_text_preview": "",
            "ingest_result": None,
        }

    ingest_res = ingest_content(
        db=db,
        owner_id=current_user.id,
        content=extracted_text,
        provider=provider,
        source_type=source_type,
        conversation_id=conversation_id,
        attachment_id=attachment.id,
        content_reference=f"attachment://{attachment.id}/{safe_name}",
        metadata={"file_name": safe_name, "file_type": ext, "size_bytes": size_bytes},
    )
    attachment.processing_status = ingest_res.processing_status
    db.commit()

    return {
        "success": True,
        "attachment_id": attachment.id,
        "file_name": safe_name,
        "extracted_text_preview": extracted_text[:500],
        "ingest_result": ingest_res.model_dump(),
    }


@router.post("/audio/transcribe")
async def transcribe_audio_upload(
    file: UploadFile = File(...),
    language: Optional[str] = Form(default=None),
    conversation_id: Optional[str] = Form(default=None),
    ingest_memories: bool = Form(default=True),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
    provider: LLMProvider = Depends(get_provider),
) -> dict:
    safe_name, ext, size_bytes, storage_path = await save_user_upload(current_user.id, file)
    if size_bytes == 0:
        delete_stored_file(storage_path)
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Recorded audio file is empty. Please speak before stopping.",
        )

    attachment = Attachment(
        user_id=current_user.id,
        file_name=safe_name,
        file_type=file.content_type or ext,
        file_size_bytes=size_bytes,
        storage_path=storage_path,
        processing_status="transcribing",
    )
    db.add(attachment)
    db.commit()
    db.refresh(attachment)

    try:
        transcription = provider.transcribe_audio(storage_path, safe_name, language=language)
    except Exception as exc:
        delete_stored_file(storage_path)
        attachment.processing_status = "failed"
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=f"Audio transcription unavailable: {exc}",
        )

    transcript_text = transcription.get("text", "")
    detected_lang = transcription.get("language", language or "en")

    ingest_res = None
    if ingest_memories and transcript_text:
        ingest_res = ingest_content(
            db=db,
            owner_id=current_user.id,
            content=transcript_text,
            provider=provider,
            source_type="voice",
            language_hint=detected_lang,
            conversation_id=conversation_id,
            attachment_id=attachment.id,
            content_reference=f"audio://{attachment.id}/{safe_name}",
            metadata={"file_name": safe_name, "transcription_model": transcription.get("model")},
        ).model_dump()

    # Privacy check: do not retain raw voice recordings if retention setting is false
    prefs = get_or_create_preferences(db, current_user)
    retain_audio = bool((prefs.retention_settings or {}).get("retain_audio_files", False))
    if not retain_audio:
        delete_stored_file(storage_path)
        attachment.storage_path = "purged_after_transcription"

    attachment.processing_status = "transcribed"
    db.commit()

    return {
        "success": True,
        "attachment_id": attachment.id,
        "transcript": transcript_text,
        "language": detected_lang,
        "duration": transcription.get("duration"),
        "audio_retained": retain_audio,
        "ingest_result": ingest_res,
    }
