"""Export all ORM models so SQLAlchemy metadata and Alembic discover them."""

from app.models.conversation import Attachment, Conversation, Message
from app.models.entity import Entity
from app.models.memory import (
    Conflict,
    ConflictMemory,
    Memory,
    MemoryEvent,
    MemoryRelationship,
    MemorySource,
)
from app.models.source import Source
from app.models.user import User, UserPreference

__all__ = [
    "User",
    "UserPreference",
    "Entity",
    "Conversation",
    "Message",
    "Attachment",
    "Source",
    "Memory",
    "MemorySource",
    "MemoryRelationship",
    "Conflict",
    "ConflictMemory",
    "MemoryEvent",
]
