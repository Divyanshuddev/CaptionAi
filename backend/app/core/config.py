"""Application settings loaded from backend/.env and root .env.local (Neon)."""

from functools import lru_cache
from pathlib import Path
from typing import Literal

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict

SupportedProvider = Literal["gemini", "openrouter", "openai", "anthropic", "openai_compatible"]

DEFAULT_MODELS: dict[str, str] = {
    "gemini": "gemini-2.5-flash",
    "openrouter": "google/gemini-2.5-flash",
    "openai": "gpt-4o-mini",
    "anthropic": "claude-sonnet-4-20250514",
    "openai_compatible": "gpt-4o-mini",
}

BACKEND_DIR = Path(__file__).resolve().parents[2]
ROOT_DIR = BACKEND_DIR.parent


class Settings(BaseSettings):
    """Runtime configuration for CaptionAI backend."""

    model_config = SettingsConfigDict(
        env_file=(
            BACKEND_DIR / ".env",
            ROOT_DIR / ".env",
            ROOT_DIR / ".env.local",
        ),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_name: str = "CaptionAI API"
    app_version: str = "1.0.0"

    ai_provider: str = Field(default="gemini", alias="AI_PROVIDER")
    ai_api_key: str = Field(default="", alias="AI_API_KEY")
    ai_model: str = Field(default="", alias="AI_MODEL")
    caption_model: str = Field(default="", alias="CAPTION_MODEL")
    ai_base_url: str = Field(default="", alias="AI_BASE_URL")
    ai_timeout_seconds: float = Field(default=60.0, alias="AI_TIMEOUT_SECONDS")

    database_url: str = Field(default="sqlite:///./caption_ai.db", alias="DATABASE_URL")
    database_url_unpooled: str = Field(default="", alias="DATABASE_URL_UNPOOLED")
    neon_branch: str = Field(default="", alias="NEON_BRANCH")
    enable_history: bool = Field(default=True, alias="ENABLE_HISTORY")

    max_upload_size_mb: int = Field(default=10, alias="MAX_UPLOAD_SIZE_MB")
    cors_origins: str = Field(
        default="http://localhost:5173,http://127.0.0.1:5173",
        alias="CORS_ORIGINS",
    )
    cors_origin_regex: str = Field(default="", alias="CORS_ORIGIN_REGEX")
    app_url: str = Field(default="", alias="APP_URL")

    @property
    def normalized_provider(self) -> str:
        """Return lowercase trimmed AI provider name."""
        return (self.ai_provider or "gemini").strip().lower()

    @property
    def resolved_vision_model(self) -> str:
        """Return configured vision model or sensible provider default."""
        if self.ai_model and self.ai_model.strip():
            return self.ai_model.strip()
        return DEFAULT_MODELS.get(self.normalized_provider, "gemini-2.5-flash")

    @property
    def resolved_caption_model(self) -> str:
        """Return configured caption model or fall back to vision model."""
        if self.caption_model and self.caption_model.strip():
            return self.caption_model.strip()
        return self.resolved_vision_model

    @property
    def max_upload_bytes(self) -> int:
        """Maximum allowed upload size in bytes."""
        return max(1, self.max_upload_size_mb) * 1024 * 1024

    @property
    def cors_origin_list(self) -> list[str]:
        """Parse comma-separated CORS origins and strip trailing slashes."""
        return [
            origin.strip().rstrip("/")
            for origin in self.cors_origins.split(",")
            if origin.strip()
        ]

    @property
    def resolved_app_url(self) -> str:
        """Public frontend URL for OpenRouter HTTP-Referer header."""
        if self.app_url and self.app_url.strip():
            return self.app_url.strip().rstrip("/")
        for origin in self.cors_origin_list:
            if "localhost" not in origin and "127.0.0.1" not in origin:
                return origin
        return "http://localhost:5173"

    @property
    def is_ai_configured(self) -> bool:
        """Check whether AI credentials are present for the selected provider."""
        provider = self.normalized_provider
        if provider == "openai_compatible" and self.ai_base_url.strip():
            is_local = any(
                host in self.ai_base_url.lower()
                for host in ("localhost", "127.0.0.1", "0.0.0.0")
            )
            if is_local:
                return True
        return bool(self.ai_api_key and self.ai_api_key.strip())

    @property
    def is_postgres(self) -> bool:
        """Return True when DATABASE_URL targets PostgreSQL / Lakebase Postgres."""
        return (self.database_url or "").strip().lower().startswith(("postgres://", "postgresql://"))

    @property
    def database_backend(self) -> str:
        """Return human-readable active database backend identifier."""
        return "postgres" if self.is_postgres else "sqlite"

    @property
    def direct_database_url(self) -> str:
        """Return direct (unpooled) Postgres URL for DDL/migrations, falling back to DATABASE_URL."""
        if self.database_url_unpooled and self.database_url_unpooled.strip():
            return self.database_url_unpooled.strip()
        return self.database_url.strip()

    @property
    def sqlite_path(self) -> str:
        """Extract SQLite filesystem path from DATABASE_URL."""
        url = (self.database_url or "sqlite:///./caption_ai.db").strip()
        if url.startswith("sqlite:///"):
            return url[len("sqlite:///"):]
        if url.startswith("sqlite://"):
            return url[len("sqlite://"):]
        return url


@lru_cache
def get_settings() -> Settings:
    """Return cached Settings instance (can be cleared in tests)."""
    return Settings()
