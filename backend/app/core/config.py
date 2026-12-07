from functools import lru_cache
from typing import Literal
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    app_name: str = "Mira API"
    database_url: str = "sqlite:///./mira.db"
    secret_key: str = "mira-dev-secret-change-me"
    token_expire_days: int = 30
    # Local preview fallback, disabled in deployed environments by default.
    preview_body_auth_enabled: bool = False
    cors_origins: str = "*"
    cors_origin_regex: str = ""

    # Optional path to an explicitly reviewed GYN reference JSON file.
    gyn_dataset_path: str | None = None
    # Local aggregate only; never load participant rows into chat or user logs.
    fedcycle_summary_path: str | None = str(Path(__file__).resolve().parents[3] / "private-data" / "fedcycle_summary.json")

    pcos_summary_path: str | None = str(Path(__file__).resolve().parents[3] / "private-data" / "pcos_infertility_summary.json")

    # Provider settings retained for future grounded generation; current chat is extractive.
    llm_provider: Literal["auto", "openai", "anthropic"] = "auto"
    openai_api_key: str | None = None
    anthropic_api_key: str | None = None
    openai_model: str = "gpt-4o"
    anthropic_model: str = "claude-sonnet-4-5"
    llm_temperature: float = 0.7

    # Responsiveness: never let a slow provider make Mira feel dead.
    # - llm_timeout_seconds: hard cap per provider call (non-streaming + first
    #   token of a stream). On timeout we fall back to the mock engine.
    # - llm_stream_timeout_seconds: cap for the whole stream.
    # - chat_stream_enabled: kill-switch for POST /chat/stream.
    llm_timeout_seconds: float = 25.0
    llm_stream_timeout_seconds: float = 60.0
    llm_max_tokens: int = 700
    chat_stream_enabled: bool = True


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
