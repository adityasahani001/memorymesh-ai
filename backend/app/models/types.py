"""Portable SQLAlchemy column types supporting PostgreSQL+pgvector and SQLite dev fallback."""

from __future__ import annotations

import json
import uuid
from datetime import datetime, timezone
from typing import Any, Optional

from sqlalchemy import JSON, Text, TypeDecorator
from sqlalchemy.dialects.postgresql import JSONB

try:
    from pgvector.sqlalchemy import Vector as PgVector
except ImportError:  # pragma: no cover
    PgVector = None


def new_id() -> str:
    """Generate a new UUID4 string identifier."""
    return str(uuid.uuid4())


def utc_now() -> datetime:
    """Return timezone-aware UTC timestamp."""
    return datetime.now(timezone.utc)


class JSONType(TypeDecorator):
    """Uses PostgreSQL JSONB when on PostgreSQL, standard JSON otherwise."""

    impl = JSON
    cache_ok = True

    def load_dialect_impl(self, dialect):
        if dialect.name == "postgresql":
            return dialect.type_descriptor(JSONB(astext_type=Text()))
        return dialect.type_descriptor(JSON())


class VectorType(TypeDecorator):
    """Uses pgvector VECTOR(dim) on PostgreSQL and JSON float list on SQLite."""

    impl = JSON
    cache_ok = True

    def __init__(self, dim: int = 768):
        super().__init__()
        self.dim = dim

    def load_dialect_impl(self, dialect):
        if dialect.name == "postgresql" and PgVector is not None:
            return dialect.type_descriptor(PgVector(self.dim))
        return dialect.type_descriptor(JSON())

    def process_bind_param(self, value: Optional[list[float]], dialect) -> Any:
        if value is None:
            return None
        vec = [float(x) for x in value]
        if dialect.name == "postgresql" and PgVector is not None:
            return vec
        return vec

    def process_result_value(self, value: Any, dialect) -> Optional[list[float]]:
        if value is None:
            return None
        if isinstance(value, str):
            return [float(x) for x in json.loads(value)]
        return [float(x) for x in value]
