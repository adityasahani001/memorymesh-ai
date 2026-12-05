"""Temporal reasoning utilities for validity intervals and memory state transitions."""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Optional


def parse_evidence_datetime(raw: Optional[str]) -> Optional[datetime]:
    """Parse an ISO date or datetime string extracted from evidence without inventing dates."""
    if not raw or not isinstance(raw, str):
        return None
    cleaned = raw.strip()
    if not cleaned:
        return None
    try:
        dt = datetime.fromisoformat(cleaned.replace("Z", "+00:00"))
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=timezone.utc)
        return dt
    except ValueError:
        return None


def is_future_dated(valid_from: Optional[datetime], reference: Optional[datetime] = None) -> bool:
    if valid_from is None:
        return False
    ref = reference or datetime.now(timezone.utc)
    vf = valid_from if valid_from.tzinfo else valid_from.replace(tzinfo=timezone.utc)
    return vf > ref


def is_currently_valid(
    status: str,
    valid_from: Optional[datetime],
    valid_to: Optional[datetime],
    reference: Optional[datetime] = None,
) -> bool:
    """Check whether a memory is valid at the reference timestamp."""
    if status != "current":
        return False
    ref = reference or datetime.now(timezone.utc)
    if valid_from is not None:
        vf = valid_from if valid_from.tzinfo else valid_from.replace(tzinfo=timezone.utc)
        if vf > ref:
            return False
    if valid_to is not None:
        vt = valid_to if valid_to.tzinfo else valid_to.replace(tzinfo=timezone.utc)
        if vt <= ref:
            return False
    return True
