"""Application configuration loaded from environment variables."""

from __future__ import annotations

import secrets
from functools import lru_cache
from pathlib import Path
from typing import List

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Typed runtime settings for MemoryMesh."""

    model_config = SettingsConfigDict(
        env_file=(".env", "../.env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_name: str = "MemoryMesh"
    app_env: str = Field(default="development", alias="APP_ENV")
    api_version: str = Field(default="1.0.0", alias="API_VERSION")
    frontend_url: str = Field(default="http://localhost:5173", alias="FRONTEND_URL")
    cors_origins: str = Field(
        default="http://localhost:5173,http://localhost:3000",
        alias="CORS_ORIGINS",
    )

    # LLM / Audio Provider settings
    llm_provider: str = Field(default="groq", alias="LLM_PROVIDER")
    groq_api_key: str = Field(default="", alias="GROQ_API_KEY")
    groq_model: str = Field(default="openai/gpt-oss-120b", alias="GROQ_MODEL")
    groq_fallback_model: str = Field(
        default="llama-3.3-70b-versatile", alias="GROQ_FALLBACK_MODEL"
    )
    groq_audio_model: str = Field(default="whisper-large-v3", alias="GROQ_AUDIO_MODEL")
    llm_timeout_seconds: float = Field(default=30.0, alias="LLM_TIMEOUT_SECONDS")
    llm_max_retries: int = Field(default=2, alias="LLM_MAX_RETRIES")

    # Database
    database_url: str = Field(
        default="sqlite:///./memorymesh.db",
        alias="DATABASE_URL",
    )

    # Embeddings
    embedding_model: str = Field(
        default="intfloat/multilingual-e5-base", alias="EMBEDDING_MODEL"
    )
    embedding_dimension: int = Field(default=768, alias="EMBEDDING_DIMENSION")
    embedding_prefer_local_transformer: bool = Field(
        default=True, alias="EMBEDDING_PREFER_LOCAL_TRANSFORMER"
    )

    # Security
    jwt_secret: str = Field(default="", alias="JWT_SECRET")
    jwt_algorithm: str = Field(default="HS256", alias="JWT_ALGORITHM")
    jwt_expire_minutes: int = Field(default=1440, alias="JWT_EXPIRE_MINUTES")
    rate_limit_per_minute: int = Field(default=120, alias="RATE_LIMIT_PER_MINUTE")

    # Storage
    storage_provider: str = Field(default="local", alias="STORAGE_PROVIDER")
    storage_path: str = Field(default="./uploads", alias="STORAGE_PATH")
    max_upload_size_mb: int = Field(default=20, alias="MAX_UPLOAD_SIZE_MB")

    @field_validator("database_url", mode="before")
    @classmethod
    def normalize_database_url(cls, value: str | None) -> str:
        if not value or not value.strip():
            return "sqlite:///./memorymesh.db"
        url = value.strip()
        if url.startswith("postgres://"):
            return "postgresql+psycopg://" + url[len("postgres://"):]
        if url.startswith("postgresql://"):
            return "postgresql+psycopg://" + url[len("postgresql://"):]
        return url

    @field_validator("jwt_secret", mode="before")
    @classmethod
    def ensure_jwt_secret(cls, value: str | None) -> str:
        if value and value.strip():
            return value.strip()
        return ""

    @property
    def effective_jwt_secret(self) -> str:
        if self.jwt_secret:
            return self.jwt_secret
        if self.app_env.lower() == "production":
            raise RuntimeError("JWT_SECRET must be set in production")
        # Ephemeral per-process fallback only for local dev/testing when .env lacks JWT_SECRET
        return _DEV_EPHEMERAL_JWT_SECRET

    @property
    def cors_origin_list(self) -> List[str]:
        origins = [o.strip() for o in self.cors_origins.split(",") if o.strip()]
        if self.frontend_url and self.frontend_url not in origins:
            origins.append(self.frontend_url)
        return origins

    @property
    def upload_dir(self) -> Path:
        path = Path(self.storage_path).resolve()
        path.mkdir(parents=True, exist_ok=True)
        return path

    @property
    def is_postgres(self) -> bool:
        return self.database_url.startswith("postgresql")


_DEV_EPHEMERAL_JWT_SECRET = secrets.token_urlsafe(48)


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    return Settings()
