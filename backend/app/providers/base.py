"""Provider-independent LLM and audio transcription interfaces."""

from __future__ import annotations

from abc import ABC, abstractmethod
from typing import Any, Optional

from app.schemas.memory import FactExtractionBatch


class LLMProvider(ABC):
    """Abstract interface decoupling MemoryMesh core memory engine from any specific LLM vendor."""

    provider_name: str = "base"
    model_name: str = "unknown"

    @abstractmethod
    def extract_memories(
        self,
        text: str,
        language: str,
        context_hint: Optional[dict[str, Any]] = None,
    ) -> FactExtractionBatch:
        """Extract structured facts, entities, contexts, and temporal hints from text."""

    @abstractmethod
    def identify_entities(self, text: str, language: str) -> list[dict[str, Any]]:
        """Identify named entities and their types from text."""

    @abstractmethod
    def analyze_conflicts(
        self,
        existing_memory: dict[str, Any],
        candidate_fact: dict[str, Any],
        existing_reliability: float,
        incoming_reliability: float,
    ) -> dict[str, Any]:
        """Interpret ambiguous semantic conflicts between an existing memory and a candidate fact."""

    @abstractmethod
    def generate_response(
        self,
        query: str,
        target_language: str,
        current_memories: list[dict[str, Any]],
        historical_memories: list[dict[str, Any]],
        conflicts: list[dict[str, Any]],
        sources: list[dict[str, Any]],
    ) -> dict[str, Any]:
        """Generate a grounded, explainable answer from retrieved memory evidence."""

    @abstractmethod
    def translate_or_normalize(
        self,
        text: str,
        source_language: str,
        target_language: str = "en",
    ) -> str:
        """Normalize or translate text for cross-language matching and response delivery."""

    @abstractmethod
    def transcribe_audio(
        self,
        file_path: str,
        filename: str,
        language: Optional[str] = None,
    ) -> dict[str, Any]:
        """Transcribe an audio file into text and detected language."""
