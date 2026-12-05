"""Source provenance ORM model."""

from __future__ import annotations

from datetime import datetime
from typing import Any, Optional

from sqlalchemy import DateTime, Float, ForeignKey, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base
from app.models.types import JSONType, new_id, utc_now


class Source(Base):
    __tablename__ = "sources"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    owner_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    conversation_id: Mapped[Optional[str]] = mapped_column(
        String(36), ForeignKey("conversations.id", ondelete="SET NULL"), nullable=True
    )
    attachment_id: Mapped[Optional[str]] = mapped_column(
        String(36), ForeignKey("attachments.id", ondelete="SET NULL"), nullable=True
    )
    source_type: Mapped[str] = mapped_column(
        String(64), nullable=False, default="chat"
    )  # chat | official_report | document | voice | unverified_message | api_event | manual
    reliability_score: Mapped[float] = mapped_column(Float, nullable=False, default=0.75)
    original_content: Mapped[str] = mapped_column(Text, nullable=False, default="")
    original_content_reference: Mapped[str] = mapped_column(String(500), nullable=False, default="")
    original_language: Mapped[str] = mapped_column(String(16), nullable=False, default="en")
    processing_status: Mapped[str] = mapped_column(
        String(32), nullable=False, default="processed"
    )  # pending | processed | failed | skipped
    error_message: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    metadata_: Mapped[dict[str, Any]] = mapped_column(
        "metadata", JSONType, nullable=False, default=dict
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_now
    )
