from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    app_name: str = "Mira API"
    database_url: str = "sqlite:///./mira.db"
    secret_key: str = "mira-dev-secret-change-me"
    token_expire_days: int = 30
    cors_origins: str = "*"
    cors_origin_regex: str = ""

    # Real LLM keys — optional; mock engine is used when both are empty.
    openai_api_key: str | None = None
    anthropic_api_key: str | None = None
    openai_model: str = "gpt-4o"
    anthropic_model: str = "claude-sonnet-4-5"
    llm_temperature: float = 0.7


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
