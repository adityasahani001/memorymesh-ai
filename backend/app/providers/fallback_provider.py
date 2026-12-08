"""Deterministic multilingual rule-based provider used as a safe fallback and baseline."""

from __future__ import annotations

import re
from datetime import datetime, timedelta, timezone
from typing import Any, Optional

from app.providers.base import LLMProvider
from app.schemas.memory import ExtractedFact, ExtractedRelationship, FactExtractionBatch

_GREETING_PATTERN = re.compile(
    r"^(hi|hello|hey|namaste|hola|ola|thanks|thank you|ok|okay|good morning|good evening|kaise ho|kya haal hai)[!.\s?]*$",
    re.IGNORECASE,
)

_MONTHS = {
    "january": 1, "jan": 1, "february": 2, "feb": 2, "march": 3, "mar": 3,
    "april": 4, "apr": 4, "may": 5, "june": 6, "jun": 6,
    "july": 7, "jul": 7, "august": 8, "aug": 8, "september": 9, "sep": 9, "sept": 9,
    "october": 10, "oct": 10, "november": 11, "nov": 11, "december": 12, "dec": 12,
}


def _extract_context(text: str, hint: Optional[dict[str, Any]] = None) -> dict[str, Any]:
    ctx: dict[str, Any] = dict(hint or {})
    lower = text.lower()
    if any(w in lower for w in ("production", "prod ", "prod.", "live server")):
        ctx["environment"] = "production"
    elif any(w in lower for w in ("testing", "test server", "test env", "qa ")):
        ctx["environment"] = "testing"
    elif any(w in lower for w in ("staging", "stage env", "pre-prod")):
        ctx["environment"] = "staging"
    elif any(w in lower for w in ("development", "dev server", "local env")):
        ctx["environment"] = "development"
    region_match = re.search(r"\bin\s+(APAC|EU|US|EMEA|LATAM)\s+region\b", text, re.IGNORECASE)
    if region_match:
        ctx["region"] = region_match.group(1).upper()
    tier_match = re.search(r"\bfor\s+(enterprise|starter|pro|free)\s+tier\b", text, re.IGNORECASE)
    if tier_match:
        ctx["tier"] = tier_match.group(1).lower()
    return ctx


def _extract_valid_from(text: str) -> Optional[str]:
    lower = text.lower()
    # Explicit ISO date YYYY-MM-DD
    iso_match = re.search(r"\b(20\d{2}-\d{2}-\d{2})\b", text)
    if iso_match:
        return iso_match.group(1)
    # Month Day(, Year) e.g. "December 3" or "December 3, 2026"
    month_match = re.search(
        r"\b(january|jan|february|feb|march|mar|april|apr|may|june|jun|july|jul|august|aug|september|sep|sept|october|oct|november|nov|december|dec)\s+(\d{1,2})(?:,?\s+(20\d{2}))?\b",
        lower,
    )
    if month_match:
        month = _MONTHS[month_match.group(1)]
        day = int(month_match.group(2))
        year = int(month_match.group(3)) if month_match.group(3) else datetime.now(timezone.utc).year
        try:
            return datetime(year, month, day, tzinfo=timezone.utc).date().isoformat()
        except ValueError:
            pass
    now = datetime.now(timezone.utc).date()
    if "yesterday" in lower or "kal" in lower:
        return (now - timedelta(days=1)).isoformat()
    if "last week" in lower:
        return (now - timedelta(days=7)).isoformat()
    if "last month" in lower:
        return (now - timedelta(days=30)).isoformat()
    return None


def _detect_entity(text: str) -> tuple[str, str]:
    server_match = re.search(r"\b(Server\s+[A-Za-z0-9_-]+)\b", text, re.IGNORECASE)
    if server_match:
        raw = server_match.group(1).strip()
        parts = raw.split()
        normalized = f"Server {parts[1].upper()}" if len(parts) == 2 and len(parts[1]) <= 3 else raw.title()
        return normalized, "server"

    proj_match = re.search(r"\b([A-Z][A-Za-z0-9_-]+\s+(?:Project|Service|API|App|Gateway|SLA|Pipeline|Cluster|System|Team|Policy))\b", text)
    if proj_match:
        return proj_match.group(1), "project"

    lower = text.lower()
    if any(w in lower for w in ("production", "testing", "staging", "server")):
        return "Server", "server"

    if re.search(r"\b(i|my|me|main|mera|meri|hum)\b", text, re.IGNORECASE):
        return "User", "person"

    return "General", "general"


class FallbackRuleProvider(LLMProvider):
    """Deterministic multilingual extractor and grounded responder (zero hallucination fallback)."""

    provider_name = "deterministic_fallback"
    model_name = "rule-engine-v1"

    def extract_memories(
        self,
        text: str,
        language: str,
        context_hint: Optional[dict[str, Any]] = None,
    ) -> FactExtractionBatch:
        cleaned = text.strip()
        if not cleaned or _GREETING_PATTERN.match(cleaned):
            return FactExtractionBatch(
                should_store_memory=False,
                facts=[],
                reasoning="Greeting or acknowledgement belongs only in conversation history.",
            )

        segments = [
            seg.strip()
            for seg in re.split(r"(?:\r?\n)+|(?<=[.!?])\s+", cleaned)
            if seg.strip()
        ]
        if not segments:
            segments = [cleaned]

        all_facts: list[ExtractedFact] = []
        seen_keys: set[tuple[str, str, str, str]] = set()
        for seg in segments:
            for fact in self._extract_segment_facts(seg, language, context_hint):
                key = (
                    fact.entity.lower(),
                    fact.attribute.lower(),
                    (fact.normalized_value or fact.value).lower(),
                    str(sorted((fact.context or {}).items())),
                )
                if key not in seen_keys:
                    seen_keys.add(key)
                    all_facts.append(fact)

        return FactExtractionBatch(
            should_store_memory=bool(all_facts),
            facts=all_facts,
            reasoning=(
                f"Extracted {len(all_facts)} structured fact(s) across {len(segments)} segment(s)."
                if all_facts
                else "No durable structured facts identified."
            ),
        )

    def _extract_segment_facts(
        self,
        cleaned: str,
        language: str,
        context_hint: Optional[dict[str, Any]] = None,
    ) -> list[ExtractedFact]:
        if not cleaned or _GREETING_PATTERN.match(cleaned):
            return []

        # Questions should generally not create facts
        if cleaned.endswith("?") and not any(
            kw in cleaned.lower() for kw in ("uses ", "migrated", "kar raha", "completed", "started")
        ):
            return []

        facts: list[ExtractedFact] = []
        ctx = _extract_context(cleaned, context_hint)
        valid_from = _extract_valid_from(cleaned)
        entity, entity_type = _detect_entity(cleaned)
        lower = cleaned.lower()

        # 1. Python / Runtime version assertions
        py_match = re.search(r"\bpython\s+(\d+\.\d+(?:\.\d+)?)\b", cleaned, re.IGNORECASE)
        if py_match:
            ver = py_match.group(1)
            event_type = (
                "migration"
                if any(k in lower for k in ("migrat", "upgrad", "updat", "switch", "changed", "ab ", "pe "))
                else "statement"
            )
            if entity == "General" and ("production" in lower or "testing" in lower or "server" in lower):
                entity = "Server A"
                entity_type = "server"
            facts.append(
                ExtractedFact(
                    entity=entity,
                    entity_type=entity_type,
                    attribute="python_version",
                    value=f"Python {ver}",
                    normalized_value=ver,
                    context=ctx,
                    scope="entity" if entity != "User" else "user",
                    event_type=event_type,
                    valid_from=valid_from,
                    confidence=0.92 if event_type == "migration" else 0.86,
                    language=language,
                    supporting_text=cleaned,
                )
            )

        # 2. Generic software/database/framework version assertions
        tool_match = re.search(
            r"\b(postgresql|postgres|node\.?js|react|fastapi|docker|redis|ubuntu|java)\s+v?(\d+(?:\.\d+)*)\b",
            cleaned,
            re.IGNORECASE,
        )
        if tool_match:
            tool_name = tool_match.group(1).lower().replace(".", "")
            ver = tool_match.group(2)
            facts.append(
                ExtractedFact(
                    entity=entity,
                    entity_type=entity_type,
                    attribute=f"{tool_name}_version",
                    value=f"{tool_match.group(1)} {ver}",
                    normalized_value=ver,
                    context=ctx,
                    scope="entity" if entity != "User" else "user",
                    event_type="migration" if "migrat" in lower or "upgrad" in lower else "statement",
                    valid_from=valid_from,
                    confidence=0.88,
                    language=language,
                    supporting_text=cleaned,
                )
            )

        # 3. Learning progress / status assertions
        completed_match = re.search(
            r"\b(?:completed|finished|done with)\s+([A-Za-z0-9\s_+-]{2,40}?)(?:\s+(?:last|yesterday|on|and|,|\.)|$)",
            cleaned,
            re.IGNORECASE,
        )
        if completed_match:
            topic = completed_match.group(1).strip()
            facts.append(
                ExtractedFact(
                    entity=topic,
                    entity_type="skill",
                    attribute="learning_status",
                    value="Completed",
                    normalized_value="completed",
                    context=ctx,
                    scope="user",
                    event_type="progress",
                    valid_from=valid_from,
                    confidence=0.9,
                    language=language,
                    supporting_text=cleaned,
                )
            )

        started_match = re.search(
            r"\b(?:started learning|learning|started|working on)\s+([A-Za-z0-9\s_+-]{2,40}?)(?:\s+(?:last|yesterday|today|on|and|,|\.)|$)",
            cleaned,
            re.IGNORECASE,
        )
        if started_match:
            topic = started_match.group(1).strip()
            facts.append(
                ExtractedFact(
                    entity=topic,
                    entity_type="skill",
                    attribute="learning_status",
                    value="In progress",
                    normalized_value="in_progress",
                    context=ctx,
                    scope="user",
                    event_type="progress",
                    valid_from=valid_from,
                    confidence=0.88,
                    language=language,
                    supporting_text=cleaned,
                )
            )

        # 4. Key-value / structured statements ("X uses Y", "X is Y", "X preference is Y")
        if not facts:
            rel_match = re.search(
                r"\b([A-Za-z0-9_\s-]{2,40}?)\s+(?:uses|runs|runs on|is deployed on|hosted on|database is)\s+([A-Za-z0-9._\s/-]{2,60}?)(?:[.!]|$)",
                cleaned,
                re.IGNORECASE,
            )
            if rel_match:
                subj = rel_match.group(1).strip()
                obj = rel_match.group(2).strip()
                facts.append(
                    ExtractedFact(
                        entity=subj if subj.lower() not in ("it", "we", "our server") else entity,
                        entity_type=entity_type,
                        attribute="runtime_stack",
                        value=obj,
                        normalized_value=obj.lower(),
                        context=ctx,
                        scope="entity",
                        event_type="statement",
                        valid_from=valid_from,
                        confidence=0.8,
                        language=language,
                        supporting_text=cleaned,
                        relationships=[
                            ExtractedRelationship(target_entity=obj, relationship_type="DEPENDS_ON")
                        ],
                    )
                )

        # 5. User preference or general statement fallback for non-trivial assertions
        if not facts and len(cleaned.split()) >= 4:
            pref_match = re.search(
                r"\b(?:i prefer|my preferred language is|my favorite|i live in|my name is)\s+([A-Za-z0-9._\s-]{2,60})",
                cleaned,
                re.IGNORECASE,
            )
            if pref_match:
                attr = "preference"
                if "language" in lower:
                    attr = "preferred_language"
                elif "name" in lower:
                    attr = "name"
                elif "live in" in lower:
                    attr = "location"
                val = pref_match.group(1).strip().rstrip(".")
                facts.append(
                    ExtractedFact(
                        entity="User",
                        entity_type="person",
                        attribute=attr,
                        value=val,
                        normalized_value=val.lower(),
                        context=ctx,
                        scope="user",
                        event_type="preference",
                        valid_from=valid_from,
                        confidence=0.85,
                        language=language,
                        supporting_text=cleaned,
                    )
                )

        # 6. General entity-attribute assertion ("Entity attr is/was updated to Value [in/for context]")
        if not facts and entity not in ("General", "User"):
            stripped = re.sub(r"^\s*on\s+\d{4}-\d{2}-\d{2},?\s+", "", cleaned, flags=re.IGNORECASE)
            escaped_ent = re.escape(entity)
            attr_val_match = re.search(
                rf"\b{escaped_ent}\s+([a-z][a-z0-9_\s-]{{1,50}}?)\s+(?:was\s+updated\s+to|was\s+changed\s+to|was\s+migrated\s+to|updated\s+to|is)\s+(.+?)(?:\s+(?:in\s+(?:production|testing|staging|development|APAC|EU|US|EMEA|LATAM)(?:\s+region)?|for\s+(?:enterprise|starter|pro|free)\s+tier)|[.!]|$)",
                stripped,
                re.IGNORECASE,
            )
            if attr_val_match:
                raw_attr = attr_val_match.group(1).strip().lower()
                attr_key = re.sub(r"[^a-z0-9]+", "_", raw_attr).strip("_") or "value"
                raw_val = attr_val_match.group(2).strip().rstrip(".")
                is_update = any(
                    k in stripped.lower() for k in ("updated to", "changed to", "migrated to", "upgraded to")
                )
                facts.append(
                    ExtractedFact(
                        entity=entity,
                        entity_type=entity_type,
                        attribute=attr_key,
                        value=raw_val,
                        normalized_value=raw_val.lower(),
                        context=ctx,
                        scope="entity",
                        event_type="migration" if is_update else "statement",
                        valid_from=valid_from,
                        confidence=0.92 if is_update else 0.85,
                        language=language,
                        supporting_text=cleaned,
                    )
                )

        return facts

    def identify_entities(self, text: str, language: str) -> list[dict[str, Any]]:
        entity, etype = _detect_entity(text)
        return [{"name": entity, "entity_type": etype}]

    def analyze_conflicts(
        self,
        existing_memory: dict[str, Any],
        candidate_fact: dict[str, Any],
        existing_reliability: float,
        incoming_reliability: float,
    ) -> dict[str, Any]:
        if existing_memory.get("context") != candidate_fact.get("context"):
            return {
                "decision": "COEXIST",
                "conflict_type": "contextual_difference",
                "reason": "Different contexts detected; both facts can coexist.",
                "confidence": 0.9,
            }
        if incoming_reliability >= existing_reliability + 0.15:
            return {
                "decision": "UPDATE",
                "conflict_type": "temporal_update",
                "reason": "Incoming source has significantly higher reliability.",
                "confidence": 0.85,
            }
        return {
            "decision": "REVIEW",
            "conflict_type": "source_disagreement",
            "reason": "Conflicting values with insufficient authority separation; flagged for human review.",
            "confidence": 0.55,
        }

    def generate_response(
        self,
        query: str,
        target_language: str,
        current_memories: list[dict[str, Any]],
        historical_memories: list[dict[str, Any]],
        conflicts: list[dict[str, Any]],
        sources: list[dict[str, Any]],
    ) -> dict[str, Any]:
        if not current_memories and not historical_memories and not conflicts:
            no_info = {
                "hi": "मेरे पास इस बारे में अभी कोई सहेजी गई जानकारी उपलब्ध नहीं है।",
                "hinglish": "Mere paas is baare mein abhi koi stored memory available nahi hai.",
            }.get(
                target_language,
                "I do not have any stored memory matching that question yet.",
            )
            return {"text": no_info, "confidence": 0.0, "explanation": "No matching memories found."}

        lines: list[str] = []
        wants_history = any(
            k in query.lower()
            for k in ("previously", "before", "history", "changed", "old", "used to", "pehle", "purana", "itihaas")
        )
        wants_conflicts = any(
            k in query.lower()
            for k in ("conflict", "uncertain", "disagree", "disputed", "review", "why", "kyon")
        )

        primary_pool = historical_memories if (wants_history and historical_memories) else current_memories
        if not primary_pool:
            primary_pool = historical_memories

        for mem in primary_pool[:5]:
            ctx_parts = [f"{k}={v}" for k, v in (mem.get("context") or {}).items()]
            ctx_str = f" ({', '.join(ctx_parts)})" if ctx_parts else ""
            status = mem.get("status", "current")
            if target_language == "hinglish":
                lines.append(
                    f"{mem['entity_name']}{ctx_str} ka {mem['attribute']} abhi '{mem['value']}' hai [status: {status}]."
                )
            elif target_language == "hi":
                lines.append(
                    f"{mem['entity_name']}{ctx_str} का {mem['attribute']} '{mem['value']}' है [स्थिति: {status}]।"
                )
            else:
                lines.append(
                    f"{mem['entity_name']}{ctx_str} — {mem['attribute']}: {mem['value']} (status: {status})."
                )

        if wants_history and current_memories and historical_memories:
            curr_summary = "; ".join(f"{m['entity_name']}={m['value']}" for m in current_memories[:3])
            lines.append(f"Current active state: {curr_summary}.")

        if (conflicts or wants_conflicts) and conflicts:
            lines.append(
                f"Note: {len(conflicts)} unresolved or recorded conflict(s) exist for this scope."
            )

        avg_conf = (
            sum(float(m.get("confidence", 0.7)) for m in primary_pool[:5]) / len(primary_pool[:5])
            if primary_pool
            else 0.5
        )
        return {
            "text": " ".join(lines),
            "confidence": round(min(max(avg_conf, 0.0), 1.0), 2),
            "explanation": f"Grounded in {len(primary_pool)} memory record(s) and {len(sources)} source(s).",
        }

    def translate_or_normalize(
        self,
        text: str,
        source_language: str,
        target_language: str = "en",
    ) -> str:
        return text.strip()

    def transcribe_audio(
        self,
        file_path: str,
        filename: str,
        language: Optional[str] = None,
    ) -> dict[str, Any]:
        raise RuntimeError(
            "Audio transcription requires GROQ_API_KEY configured with Groq Whisper."
        )
