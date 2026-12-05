"""Document text extraction service for PDF, DOCX, TXT, MD, and JSON files."""

from __future__ import annotations

import json
from pathlib import Path


def extract_text_from_file(storage_path: str, extension: str) -> str:
    """Extract readable text from supported document formats."""
    ext = extension.lower()
    path = Path(storage_path)
    if ext in (".txt", ".md"):
        return path.read_text(encoding="utf-8", errors="replace").strip()

    if ext == ".json":
        raw = path.read_text(encoding="utf-8", errors="replace")
        try:
            parsed = json.loads(raw)
            return json.dumps(parsed, indent=2, ensure_ascii=False)
        except json.JSONDecodeError:
            return raw.strip()

    if ext == ".pdf":
        from pypdf import PdfReader

        reader = PdfReader(str(path))
        pages = [page.extract_text() or "" for page in reader.pages]
        return "\n".join(p.strip() for p in pages if p.strip()).strip()

    if ext == ".docx":
        from docx import Document

        doc = Document(str(path))
        paragraphs = [p.text.strip() for p in doc.paragraphs if p.text and p.text.strip()]
        return "\n".join(paragraphs).strip()

    return ""
