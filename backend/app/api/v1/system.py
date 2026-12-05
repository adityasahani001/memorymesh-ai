"""User settings, privacy deletion, dashboard stats, observability, and evaluation endpoints."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, get_provider
from app.core.config import get_settings
from app.core.database import get_db
from app.core.metrics import metrics
from app.models.conversation import Conversation, Message
from app.models.memory import Conflict, Memory, MemoryEvent
from app.models.source import Source
from app.models.user import User
from app.providers.base import LLMProvider
from app.data.general_dataset import GENERAL_DATASET_STEPS
from app.schemas.auth import UserPreferencesOut, UserPreferencesUpdate
from app.schemas.graph import EvaluationReport
from app.services.auth_service import get_or_create_preferences, update_user_preferences
from app.services.embedding_service import embedding_service
from app.services.evaluation_service import run_synthetic_evaluation
from app.services.ingestion_service import ingest_content

router = APIRouter(tags=["Settings, Dashboard & Evaluation"])

_LATEST_EVAL_REPORT: EvaluationReport | None = None


@router.get("/settings", response_model=UserPreferencesOut)
def get_settings_endpoint(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> UserPreferencesOut:
    prefs = get_or_create_preferences(db, current_user)
    return UserPreferencesOut(
        preferred_language=prefs.preferred_language,
        memory_settings=prefs.memory_settings or {},
        retention_settings=prefs.retention_settings or {},
        updated_at=prefs.updated_at,
    )


@router.patch("/settings", response_model=UserPreferencesOut)
def update_settings_endpoint(
    payload: UserPreferencesUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> UserPreferencesOut:
    prefs = update_user_preferences(db, current_user, payload)
    return UserPreferencesOut(
        preferred_language=prefs.preferred_language,
        memory_settings=prefs.memory_settings or {},
        retention_settings=prefs.retention_settings or {},
        updated_at=prefs.updated_at,
    )


@router.delete("/settings/account")
def delete_account_endpoint(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict:
    user_id = current_user.id
    db.delete(current_user)
    db.commit()
    return {"success": True, "deleted_user_id": user_id}


@router.get("/dashboard/stats")
def dashboard_stats(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict:
    total_memories = db.scalar(
        select(func.count(Memory.id)).where(Memory.owner_id == current_user.id)
    ) or 0
    current_memories = db.scalar(
        select(func.count(Memory.id)).where(
            Memory.owner_id == current_user.id, Memory.status == "current"
        )
    ) or 0
    historical_memories = db.scalar(
        select(func.count(Memory.id)).where(
            Memory.owner_id == current_user.id,
            Memory.status.in_(["historical", "superseded"]),
        )
    ) or 0
    unresolved_conflicts = db.scalar(
        select(func.count(Conflict.id)).where(
            Conflict.owner_id == current_user.id, Conflict.status == "unresolved"
        )
    ) or 0
    total_sources = db.scalar(
        select(func.count(Source.id)).where(Source.owner_id == current_user.id)
    ) or 0

    recent_events = db.execute(
        select(MemoryEvent, Memory)
        .join(Memory, Memory.id == MemoryEvent.memory_id)
        .where(MemoryEvent.owner_id == current_user.id)
        .order_by(MemoryEvent.created_at.desc())
        .limit(8)
    ).all()

    recent_convs = db.scalars(
        select(Conversation)
        .where(Conversation.user_id == current_user.id)
        .order_by(Conversation.updated_at.desc())
        .limit(5)
    ).all()

    settings = get_settings()
    groq_configured = bool(settings.groq_api_key and settings.groq_api_key.strip())

    disputed_memories = db.scalar(
        select(func.count(Memory.id)).where(
            Memory.owner_id == current_user.id, Memory.status == "disputed"
        )
    ) or 0
    archived_memories = db.scalar(
        select(func.count(Memory.id)).where(
            Memory.owner_id == current_user.id, Memory.status == "archived"
        )
    ) or 0

    seven_days_ago = datetime.now(timezone.utc) - timedelta(days=7)
    memories_added_7d = db.scalar(
        select(func.count(Memory.id)).where(
            Memory.owner_id == current_user.id,
            Memory.created_at >= seven_days_ago,
        )
    ) or 0

    unresolved_conflict_rows = list(
        db.scalars(
            select(Conflict.conflict_type).where(
                Conflict.owner_id == current_user.id,
                Conflict.status == "unresolved",
            )
        ).all()
    )
    high_sev = sum(
        1 for ct in unresolved_conflict_rows if ct in ("source_disagreement", "direct_contradiction")
    )
    med_sev = len(unresolved_conflict_rows) - high_sev

    all_events = list(
        db.scalars(
            select(MemoryEvent).where(MemoryEvent.owner_id == current_user.id)
        ).all()
    )
    lifecycle_counts: dict[str, int] = {}
    daily_counts: dict[str, dict[str, int]] = {}
    for ev in all_events:
        lifecycle_counts[ev.event_type] = lifecycle_counts.get(ev.event_type, 0) + 1
        day = ev.created_at.date().isoformat()
        bucket = daily_counts.setdefault(day, {"date": day, "updates": 0, "conflicts": 0, "created": 0})  # type: ignore[dict-item]
        if ev.event_type in ("CREATED", "COEXISTED"):
            bucket["created"] += 1
        elif ev.event_type in ("UPDATED", "SUPERSEDED", "MERGED"):
            bucket["updates"] += 1
        elif ev.event_type in ("DISPUTED", "RESOLVED"):
            bucket["conflicts"] += 1

    conv_summaries = []
    for c in recent_convs:
        msg_count = db.scalar(select(func.count(Message.id)).where(Message.conversation_id == c.id)) or 0
        last_msg = db.scalar(
            select(Message.content)
            .where(Message.conversation_id == c.id)
            .order_by(Message.created_at.desc())
            .limit(1)
        )
        conv_summaries.append(
            {
                "id": c.id,
                "title": c.title,
                "updated_at": c.updated_at.isoformat(),
                "message_count": int(msg_count),
                "last_message_preview": (last_msg[:100] + "...") if last_msg and len(last_msg) > 100 else (last_msg or ""),
            }
        )

    return {
        "total_memories": int(total_memories),
        "memories_added_7d": int(memories_added_7d),
        "current_memories": int(current_memories),
        "historical_memories": int(historical_memories),
        "unresolved_conflicts": int(unresolved_conflicts),
        "conflict_severity_breakdown": {
            "high": int(high_sev),
            "medium": int(med_sev),
            "total": int(len(unresolved_conflict_rows)),
        },
        "total_sources": int(total_sources),
        "embedding_backend": embedding_service.backend_name,
        "groq_configured": groq_configured,
        "active_llm_provider": f"groq ({settings.groq_model})" if groq_configured else "deterministic_fallback (rule-engine-v1)",
        "active_model": settings.groq_model if groq_configured else "rule-engine-v1",
        "memory_status_breakdown": {
            "current": int(current_memories),
            "historical": int(historical_memories),
            "disputed": int(disputed_memories),
            "archived": int(archived_memories),
        },
        "lifecycle_event_counts": lifecycle_counts,
        "daily_activity": [daily_counts[k] for k in sorted(daily_counts.keys())[-14:]],
        "recent_activity": [
            {
                "id": ev.id,
                "memory_id": mem.id,
                "entity_name": mem.entity_name,
                "attribute": mem.attribute,
                "value": mem.value,
                "status": mem.status,
                "event_type": ev.event_type,
                "reason": ev.reason,
                "created_at": ev.created_at.isoformat(),
            }
            for ev, mem in recent_events
        ],
        "recent_conversations": conv_summaries,
    }


@router.get("/dashboard/observability")
def dashboard_observability(
    _current_user: User = Depends(get_current_user),
) -> dict:
    return metrics.snapshot()


@router.post("/dashboard/seed-synthetic-demo")
def seed_synthetic_demo(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
    provider: LLMProvider = Depends(get_provider),
) -> dict:
    """Ingests the Section 21 synthetic hackathon demonstration scenario through the real MemoryMesh pipeline."""
    steps = [
        ("Server A uses Python 3.10 in production.", "official_report"),
        ("On 2026-12-03, Server A was migrated to Python 3.12 in production.", "official_report"),
        ("Server A testing environment uses Python 3.10.", "official_report"),
        ("Server A uses Python 3.10 in production.", "unverified_message"),
    ]
    results = []
    for content, stype in steps:
        res = ingest_content(
            db=db,
            owner_id=current_user.id,
            content=content,
            provider=provider,
            source_type=stype,
            metadata={"synthetic_demo": True},
        )
        results.append(res.model_dump())
    return {
        "success": True,
        "label": "Synthetic Hackathon Demo Data (ingested via live MemoryMesh engine)",
        "steps_executed": len(results),
        "results": results,
    }


@router.post("/dashboard/seed-general-dataset")
def seed_general_dataset(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
    provider: LLMProvider = Depends(get_provider),
) -> dict:
    """Ingests the curated 14-step multi-domain general dataset through the live MemoryMesh engine."""
    results = []
    for content, stype in GENERAL_DATASET_STEPS:
        res = ingest_content(
            db=db,
            owner_id=current_user.id,
            content=content,
            provider=provider,
            source_type=stype,
            metadata={"general_dataset": True},
        )
        results.append(res.model_dump())
    return {
        "success": True,
        "label": "General Multi-Domain Dataset (14 facts across 5 entities)",
        "steps_executed": len(results),
        "results": results,
    }


@router.post("/evaluation/run", response_model=EvaluationReport)
def run_evaluation(_current_user: User = Depends(get_current_user)) -> EvaluationReport:
    global _LATEST_EVAL_REPORT
    _LATEST_EVAL_REPORT = run_synthetic_evaluation()
    return _LATEST_EVAL_REPORT


@router.get("/evaluation/latest", response_model=EvaluationReport)
def latest_evaluation(_current_user: User = Depends(get_current_user)) -> EvaluationReport:
    global _LATEST_EVAL_REPORT
    if _LATEST_EVAL_REPORT is None:
        _LATEST_EVAL_REPORT = run_synthetic_evaluation()
    return _LATEST_EVAL_REPORT
