"""Multilingual language detection and normalization service (en, hi, hinglish, es, pt)."""

from __future__ import annotations

import re
from langdetect import DetectorFactory, LangDetectException, detect

DetectorFactory.seed = 42

_DEVANAGARI_RE = re.compile(r"[\u0900-\u097F]")
_HINGLISH_MARKERS = {
    "main", "mein", "kar", "raha", "rahi", "hoon", "hu", "hai", "hain",
    "kaunsa", "kaunsi", "kya", "abhi", "pehle", "purana", "kyon", "kyunki",
    "mera", "meri", "mere", "hum", "hamara", "par", "aur", "nahi", "hua",
    "gaya", "gayi", "bhi", "se", "ko", "ka", "ki", "ke",
}


def detect_language(text: str, explicit_hint: str | None = None) -> str:
    """Detect input language with explicit support for Hinglish alongside en/hi/es/pt."""
    if explicit_hint and explicit_hint.strip():
        return explicit_hint.strip().lower()

    sample = (text or "").strip()
    if not sample:
        return "en"

    if _DEVANAGARI_RE.search(sample):
        return "hi"

    tokens = set(re.findall(r"[a-zA-Z]+", sample.lower()))
    hinglish_hits = len(tokens & _HINGLISH_MARKERS)
    if hinglish_hits >= 2 or (hinglish_hits >= 1 and any(w in tokens for w in ("hoon", "kaunsa", "abhi", "pehle", "raha"))):
        return "hinglish"

    try:
        detected = detect(sample)
        if detected in ("en", "hi", "es", "pt"):
            return detected
        return detected
    except LangDetectException:
        return "en"
