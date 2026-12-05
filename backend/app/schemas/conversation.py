"""Conversation, message, and attachment schemas."""

from __future__ import annotations

from datetime import datetime
from typing import Any, Optional

from pydantic import BaseModel, Field


class ConversationCreate(BaseModel):
    title: str = Field(default="New Conversation", min_length=1, max_length=255)


class ConversationUpdate(BaseModel):
    title: str = Field(min_length=1, max_length=255)


class ConversationOut(BaseModel):
    id: str
    user_id: str
    title: str
    created_at: datetime
    updated_at: datetime
    message_count: int = 0
    last_message_preview: Optional[str] = None

    model_config = {"from_attributes": True}


class MessageCreate(BaseModel):
    content: str = Field(min_length=1, max_length=50000)
    language: Optional[str] = Field(default=None, max_length=16)
    message_type: str = Field(default="text", max_length=32)
    source_type: str = Field(default="chat", max_length=64)
    attachment_id: Optional[str] = None
    extract_memories: bool = True


class MessageOut(BaseModel):
    id: str
    conversation_id: str
    sender: str
    content: str
    language: str
    message_type: str
    source_id: Optional[str] = None
    attachment_id: Optional[str] = None
    processing_status: str
    created_at: datetime

    model_config = {"from_attributes": True}


class ChatTurnResponse(BaseModel):
    user_message: MessageOut
    assistant_message: MessageOut
    extracted_decisions: list[dict[str, Any]] = Field(default_factory=list)
    query_response: dict[str, Any]


class AttachmentOut(BaseModel):
    id: str
    user_id: str
    file_name: str
    file_type: str
    file_size_bytes: int
    processing_status: str
    created_at: datetime

    model_config = {"from_attributes": True}
