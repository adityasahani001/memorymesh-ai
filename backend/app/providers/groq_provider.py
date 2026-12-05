"""Groq LLM & Whisper provider with structured JSON validation, retries, backoff, and safe fallback."""

from __future__ import annotations

import json
import time
from pathlib import Path
from typing import Any, Optional

import httpx
from pydantic import ValidationError

from app.core.config import get_settings
from app.core.logging import get_logger
from app.core.metrics import metrics
from app.providers.base import LLMProvider
from app.providers.fallback_provider import FallbackRuleProvider
from app.schemas.memory import FactExtractionBatch

logger = get_logger("groq_provider")


class GroqProvider(LLMProvider):
    """Groq API implementation of LLMProvider using OpenAI-compatible chat completions & Whisper."""

    provider_name = "groq"
    BASE_URL = "https://api.groq.com/openai/v1"

    def __init__(self) -> None:
        self.settings = get_settings()
        self.model_name = self.settings.groq_model
        self.fallback = FallbackRuleProvider()

    @property
    def is_configured(self) -> bool:
        return bool(self.settings.groq_api_key and self.settings.groq_api_key.strip())

    def _chat_json(
        self,
        system_prompt: str,
        user_prompt: str,
        model: Optional[str] = None,
        temperature: float = 0.1,
    ) -> dict[str, Any]:
        if not self.is_configured:
            raise RuntimeError("GROQ_API_KEY is not configured")

        chosen_model = model or self.settings.groq_model
        headers = {
            "Authorization": f"Bearer {self.settings.groq_api_key}",
            "Content-Type": "application/json",
        }
        payload = {
            "model": chosen_model,
            "temperature": temperature,
            "response_format": {"type": "json_object"},
            "messages": [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ],
        }

        last_exc: Optional[Exception] = None
        max_attempts = max(1, self.settings.llm_max_retries + 1)

        for attempt in range(max_attempts):
            started = time.perf_counter()
            try:
                with httpx.Client(timeout=self.settings.llm_timeout_seconds) as client:
                    resp = client.post(
                        f"{self.BASE_URL}/chat/completions",
                        headers=headers,
                        json=payload,
                    )
                elapsed_ms = (time.perf_counter() - started) * 1000
                metrics.record_latency("llm_ms", elapsed_ms)

                if resp.status_code == 429 or resp.status_code >= 500:
                    retry_after = float(resp.headers.get("retry-after", 1.0))
                    metrics.increment("provider_errors")
                    logger.warning(
                        "Groq transient HTTP %s on attempt %s",
                        resp.status_code,
                        attempt + 1,
                    )
                    if attempt + 1 < max_attempts:
                        time.sleep(min(retry_after, 5.0) * (attempt + 1))
                        continue
                    resp.raise_for_status()

                resp.raise_for_status()
                body = resp.json()
                usage = body.get("usage") or {}
                if usage.get("total_tokens"):
                    metrics.increment("llm_tokens_total", int(usage["total_tokens"]))

                content = body["choices"][0]["message"]["content"]
                return json.loads(content)
            except (httpx.HTTPError, KeyError, IndexError, json.JSONDecodeError) as exc:
                last_exc = exc
                metrics.increment("provider_errors")
                if attempt == 0 and chosen_model != self.settings.groq_fallback_model:
                    # Try configured fallback model once if primary model rejects json_object or fails
                    chosen_model = self.settings.groq_fallback_model
                    payload["model"] = chosen_model
                    continue
                if attempt + 1 < max_attempts:
                    time.sleep(0.5 * (attempt + 1))

        raise RuntimeError(f"Groq chat completion failed: {last_exc}")

    def extract_memories(
        self,
        text: str,
        language: str,
        context_hint: Optional[dict[str, Any]] = None,
    ) -> FactExtractionBatch:
        if not self.is_configured:
            return self.fallback.extract_memories(text, language, context_hint)

        system_prompt = (
            "You are MemoryMesh's structured fact extraction engine. "
            "Extract durable facts from multilingual user inputs (English, Hindi, Hinglish, Spanish, Portuguese). "
            "Do NOT extract greetings or pure questions. Normalize attributes to snake_case. "
            "Never invent dates; only include valid_from/valid_to ISO dates if supported by text evidence. "
            "Return strict JSON matching: "
            '{"should_store_memory": bool, "reasoning": str, "facts": [{'
            '"entity": str, "entity_type": str, "attribute": str, "value": str, '
            '"normalized_value": str, "context": dict, "scope": "conversation|user|entity", '
            '"event_type": str, "valid_from": str|null, "valid_to": str|null, '
            '"confidence": float, "language": str, "uncertainty": str|null, '
            '"supporting_text": str, "relationships": [{"target_entity": str, "relationship_type": str}]}]}'
        )
        user_prompt = json.dumps(
            {
                "text": text,
                "detected_language": language,
                "context_hint": context_hint or {},
            }
        )
        try:
            raw = self._chat_json(system_prompt, user_prompt)
            return FactExtractionBatch.model_validate(raw)
        except (RuntimeError, ValidationError) as exc:
            logger.warning("Falling back from Groq extract_memories: %s", exc)
            return self.fallback.extract_memories(text, language, context_hint)

    def identify_entities(self, text: str, language: str) -> list[dict[str, Any]]:
        if not self.is_configured:
            return self.fallback.identify_entities(text, language)
        try:
            raw = self._chat_json(
                'Return JSON {"entities": [{"name": str, "entity_type": str}]}.',
                json.dumps({"text": text, "language": language}),
            )
            entities = raw.get("entities")
            if isinstance(entities, list):
                return entities
        except Exception as exc:
            logger.warning("Falling back from Groq identify_entities: %s", exc)
        return self.fallback.identify_entities(text, language)

    def analyze_conflicts(
        self,
        existing_memory: dict[str, Any],
        candidate_fact: dict[str, Any],
        existing_reliability: float,
        incoming_reliability: float,
    ) -> dict[str, Any]:
        if not self.is_configured:
            return self.fallback.analyze_conflicts(
                existing_memory, candidate_fact, existing_reliability, incoming_reliability
            )
        system_prompt = (
            "Analyze whether an existing memory and candidate fact conflict, coexist in different contexts, "
            "or represent a valid temporal update. Never assume newest is automatically correct when source reliability is low. "
            'Return strict JSON: {"decision": "UPDATE|COEXIST|REVIEW|REJECT", "conflict_type": str, "reason": str, "confidence": float}'
        )
        try:
            raw = self._chat_json(
                system_prompt,
                json.dumps(
                    {
                        "existing_memory": existing_memory,
                        "candidate_fact": candidate_fact,
                        "existing_reliability": existing_reliability,
                        "incoming_reliability": incoming_reliability,
                    }
                ),
            )
            if raw.get("decision") in {"UPDATE", "COEXIST", "REVIEW", "REJECT"}:
                return raw
        except Exception as exc:
            logger.warning("Falling back from Groq analyze_conflicts: %s", exc)
        return self.fallback.analyze_conflicts(
            existing_memory, candidate_fact, existing_reliability, incoming_reliability
        )

    def generate_response(
        self,
        query: str,
        target_language: str,
        current_memories: list[dict[str, Any]],
        historical_memories: list[dict[str, Any]],
        conflicts: list[dict[str, Any]],
        sources: list[dict[str, Any]],
    ) -> dict[str, Any]:
        if not self.is_configured:
            return self.fallback.generate_response(
                query, target_language, current_memories, historical_memories, conflicts, sources
            )
        if not current_memories and not historical_memories and not conflicts:
            return self.fallback.generate_response(
                query, target_language, current_memories, historical_memories, conflicts, sources
            )

        system_prompt = (
            "You are MemoryMesh's context-aware response generator. "
            "Answer ONLY using the provided current_memories, historical_memories, conflicts, and sources. "
            "Do NOT invent facts. Distinguish current vs historical state clearly. Mention unresolved conflicts when relevant. "
            f"Respond in language code '{target_language}' (hinglish means Romanized Hindi-English mix). "
            'Return strict JSON: {"text": str, "confidence": float, "explanation": str}'
        )
        try:
            raw = self._chat_json(
                system_prompt,
                json.dumps(
                    {
                        "query": query,
                        "target_language": target_language,
                        "current_memories": current_memories[:10],
                        "historical_memories": historical_memories[:10],
                        "conflicts": conflicts[:5],
                        "sources": sources[:10],
                    },
                    default=str,
                ),
                temperature=0.15,
            )
            if isinstance(raw.get("text"), str) and raw["text"].strip():
                return {
                    "text": raw["text"].strip(),
                    "confidence": float(raw.get("confidence", 0.85)),
                    "explanation": str(raw.get("explanation", "Generated by Groq from verified memories.")),
                }
        except Exception as exc:
            logger.warning("Falling back from Groq generate_response: %s", exc)
        return self.fallback.generate_response(
            query, target_language, current_memories, historical_memories, conflicts, sources
        )

    def translate_or_normalize(
        self,
        text: str,
        source_language: str,
        target_language: str = "en",
    ) -> str:
        if not self.is_configured or source_language == target_language:
            return self.fallback.translate_or_normalize(text, source_language, target_language)
        try:
            raw = self._chat_json(
                'Translate/normalize text cleanly while preserving technical identifiers. Return JSON {"normalized_text": str}.',
                json.dumps(
                    {
                        "text": text,
                        "source_language": source_language,
                        "target_language": target_language,
                    }
                ),
            )
            if isinstance(raw.get("normalized_text"), str):
                return raw["normalized_text"].strip()
        except Exception:
            pass
        return self.fallback.translate_or_normalize(text, source_language, target_language)

    def transcribe_audio(
        self,
        file_path: str,
        filename: str,
        language: Optional[str] = None,
    ) -> dict[str, Any]:
        if not self.is_configured:
            return self.fallback.transcribe_audio(file_path, filename, language)

        started = time.perf_counter()
        headers = {"Authorization": f"Bearer {self.settings.groq_api_key}"}
        data: dict[str, Any] = {
            "model": self.settings.groq_audio_model,
            "response_format": "verbose_json",
        }
        # Groq Whisper accepts ISO-639-1 codes; omit non-standard codes like 'hinglish' so Whisper auto-detects
        if language and language.lower() in {"en", "hi", "es", "pt", "fr", "de"}:
            data["language"] = language.lower()

        ext_mime = {
            ".webm": "audio/webm",
            ".mp4": "audio/mp4",
            ".m4a": "audio/mp4",
            ".ogg": "audio/ogg",
            ".wav": "audio/wav",
            ".mp3": "audio/mpeg",
        }
        mime = "audio/webm"
        for ext_key, mime_val in ext_mime.items():
            if filename.lower().endswith(ext_key):
                mime = mime_val
                break

        with open(file_path, "rb") as audio_file:
            files = {"file": (filename, audio_file, mime)}
            with httpx.Client(timeout=max(self.settings.llm_timeout_seconds, 60.0)) as client:
                resp = client.post(
                    f"{self.BASE_URL}/audio/transcriptions",
                    headers=headers,
                    data=data,
                    files=files,
                )
        metrics.record_latency("audio_transcription_ms", (time.perf_counter() - started) * 1000)
        if resp.status_code >= 400:
            raise RuntimeError(f"Groq Whisper HTTP {resp.status_code}: {resp.text[:300]}")
        payload = resp.json()
        return {
            "text": payload.get("text", "").strip(),
            "language": payload.get("language", language or "en"),
            "duration": payload.get("duration"),
            "model": self.settings.groq_audio_model,
        }


def get_llm_provider() -> LLMProvider:
    """Factory returning the configured provider."""
    settings = get_settings()
    if settings.llm_provider.lower() == "groq":
        return GroqProvider()
    return FallbackRuleProvider()
