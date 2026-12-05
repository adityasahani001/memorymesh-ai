"""Controlled local file storage service with extension and size validation."""

from __future__ import annotations

import re
import uuid
from pathlib import Path

from fastapi import HTTPException, UploadFile, status

from app.core.config import get_settings

ALLOWED_EXTENSIONS = {
    ".txt", ".md", ".pdf", ".docx", ".json",
    ".wav", ".mp3", ".webm", ".ogg", ".m4a",
    ".png", ".jpg", ".jpeg",
}


def sanitize_filename(name: str) -> str:
    base = Path(name).name
    cleaned = re.sub(r"[^A-Za-z0-9._-]", "_", base)
    return cleaned or f"upload_{uuid.uuid4().hex[:8]}"


async def save_user_upload(user_id: str, file: UploadFile) -> tuple[str, str, int, str]:
    """Validate and save an uploaded file under user-scoped storage. Returns (safe_name, ext, size, storage_path)."""
    settings = get_settings()
    safe_name = sanitize_filename(file.filename or "upload.bin")
    ext = Path(safe_name).suffix.lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unsupported file extension '{ext}'.",
        )

    data = await file.read()
    max_bytes = settings.max_upload_size_mb * 1024 * 1024
    if len(data) > max_bytes:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=f"File exceeds maximum allowed size of {settings.max_upload_size_mb} MB.",
        )

    user_dir = settings.upload_dir / user_id
    user_dir.mkdir(parents=True, exist_ok=True)
    unique_name = f"{uuid.uuid4().hex}_{safe_name}"
    dest = user_dir / unique_name
    dest.write_bytes(data)
    return safe_name, ext, len(data), str(dest)


def delete_stored_file(storage_path: str) -> None:
    try:
        path = Path(storage_path)
        if path.exists() and path.is_file():
            path.unlink()
    except OSError:
        pass
