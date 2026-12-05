"""Multilingual embedding service supporting intfloat/multilingual-e5-base with E5 query/passage prefixes."""

from __future__ import annotations

import hashlib
import math
import re
import time
from typing import Iterable

import numpy as np

from app.core.config import get_settings
from app.core.logging import get_logger
from app.core.metrics import metrics

logger = get_logger("embedding_service")

# Lightweight cross-lingual synonym map for deterministic fallback mode when torch/sentence-transformers is absent
_CROSS_LINGUAL_SYNONYMS = {
    "abhi": "current",
    "vartaman": "current",
    "present": "current",
    "pehle": "previous",
    "purana": "previous",
    "kaunsa": "which",
    "kya": "what",
    "mein": "in",
    "use": "uses",
    "kar": "do",
    "raha": "running",
    "hoon": "am",
    "prod": "production",
    "test": "testing",
    "qa": "testing",
    "python": "python",
    "version": "version",
}


class EmbeddingService:
    """Generates normalized embeddings with E5 'query: ' and 'passage: ' prefixes."""

    def __init__(self) -> None:
        self.settings = get_settings()
        self.dim = self.settings.embedding_dimension
        self._model = None
        self._tried_load = False

    def _load_transformer_if_available(self) -> None:
        if self._tried_load:
            return
        self._tried_load = True
        if not self.settings.embedding_prefer_local_transformer:
            return
        try:
            from sentence_transformers import SentenceTransformer  # type: ignore

            self._model = SentenceTransformer(self.settings.embedding_model)
            logger.info("Loaded SentenceTransformer model: %s", self.settings.embedding_model)
        except Exception as exc:
            logger.info(
                "Using deterministic 768-d multilingual projection embedder (SentenceTransformer unavailable: %s)",
                exc,
            )
            self._model = None

    @property
    def backend_name(self) -> str:
        self._load_transformer_if_available()
        return self.settings.embedding_model if self._model is not None else "deterministic-e5-fallback"

    def format_passage(self, text: str) -> str:
        cleaned = text.strip()
        return cleaned if cleaned.startswith("passage:") else f"passage: {cleaned}"

    def format_query(self, text: str) -> str:
        cleaned = text.strip()
        return cleaned if cleaned.startswith("query:") else f"query: {cleaned}"

    def embed_passage(self, text: str) -> list[float]:
        return self._embed(self.format_passage(text), is_query=False)

    def embed_query(self, text: str) -> list[float]:
        return self._embed(self.format_query(text), is_query=True)

    def _embed(self, prefixed_text: str, is_query: bool) -> list[float]:
        started = time.perf_counter()
        self._load_transformer_if_available()
        if self._model is not None:
            vec = self._model.encode(prefixed_text, normalize_embeddings=True)
            metrics.record_latency("embedding_ms", (time.perf_counter() - started) * 1000)
            return [float(x) for x in vec.tolist()]

        vec_list = self._deterministic_multilingual_vector(prefixed_text, is_query=is_query)
        metrics.record_latency("embedding_ms", (time.perf_counter() - started) * 1000)
        return vec_list

    def _deterministic_multilingual_vector(self, prefixed_text: str, is_query: bool) -> list[float]:
        body = prefixed_text.split(":", 1)[1] if ":" in prefixed_text else prefixed_text
        tokens = re.findall(r"[a-zA-Z0-9._\u0900-\u097F]+", body.lower())
        expanded: list[str] = []
        for tok in tokens:
            expanded.append(tok)
            if tok in _CROSS_LINGUAL_SYNONYMS:
                expanded.append(_CROSS_LINGUAL_SYNONYMS[tok])

        vec = np.zeros(self.dim, dtype=np.float32)
        for tok in expanded:
            digest = hashlib.blake2b(f"tok:{tok}".encode("utf-8"), digest_size=8).digest()
            idx = int.from_bytes(digest[:4], "little") % self.dim
            sign = 1.0 if (digest[4] & 1) == 0 else -1.0
            vec[idx] += sign * 2.0

            # Character trigrams for morphological & cross-script similarity
            padded = f"^{tok}$"
            for i in range(max(1, len(padded) - 2)):
                tri = padded[i : i + 3]
                tdigest = hashlib.blake2b(f"tri:{tri}".encode("utf-8"), digest_size=8).digest()
                tidx = int.from_bytes(tdigest[:4], "little") % self.dim
                tsign = 1.0 if (tdigest[4] & 1) == 0 else -1.0
                vec[tidx] += tsign * 0.5

        norm = float(np.linalg.norm(vec))
        if norm > 0:
            vec /= norm
        return [round(float(x), 6) for x in vec.tolist()]

    @staticmethod
    def cosine_similarity(a: Iterable[float] | None, b: Iterable[float] | None) -> float:
        if a is None or b is None:
            return 0.0
        va = np.asarray(list(a), dtype=np.float32)
        vb = np.asarray(list(b), dtype=np.float32)
        if va.size == 0 or vb.size == 0 or va.size != vb.size:
            return 0.0
        denom = float(np.linalg.norm(va) * np.linalg.norm(vb))
        if denom == 0.0:
            return 0.0
        val = float(np.dot(va, vb) / denom)
        return max(-1.0, min(1.0, val))


embedding_service = EmbeddingService()
