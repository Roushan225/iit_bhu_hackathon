from functools import lru_cache
from pathlib import Path

from pydantic import AliasChoices, Field, SecretStr, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

RAG_EMBEDDING_DIMENSIONS = 768


class Settings(BaseSettings):
    database_url: str | None = Field(default=None, repr=False)
    gemini_api_key: SecretStr | None = Field(default=None, repr=False)
    rag_api_token: SecretStr | None = Field(default=None, repr=False)
    logfire_token: SecretStr | None = Field(default=None, repr=False)
    livekit_url: str | None = None
    livekit_api_key: SecretStr | None = Field(default=None, repr=False)
    livekit_api_secret: SecretStr | None = Field(default=None, repr=False)
    voice_worker_autostart: bool = Field(default=True)
    litellm_proxy_url: str = Field(default="http://127.0.0.1:4000")
    litellm_master_key: SecretStr | None = Field(default=None, repr=False)
    litellm_request_extraction_model: str = Field(
        default="gpt-oss-20b", pattern=r"^[A-Za-z0-9._-]+$"
    )
    litellm_rag_generation_model: str = Field(
        default="gpt-oss-120b", pattern=r"^[A-Za-z0-9._-]+$"
    )
    litellm_vendor_research_model: str = Field(
        default="gpt-oss-120b", pattern=r"^[A-Za-z0-9._-]+$"
    )
    litellm_finance_model: str = Field(
        default="gpt-oss-20b", pattern=r"^[A-Za-z0-9._-]+$"
    )
    litellm_compliance_model: str = Field(
        default="gpt-oss-120b", pattern=r"^[A-Za-z0-9._-]+$"
    )
    logfire_service_name: str = Field(default="procurepilot-api")
    logfire_environment: str = Field(default="development")
    langsmith_tracing: bool = Field(
        default=False,
        validation_alias=AliasChoices("LANGSMITH_TRACING", "LANGCHAIN_TRACING_V2"),
    )
    langsmith_api_key: SecretStr | None = Field(
        default=None,
        repr=False,
        validation_alias=AliasChoices("LANGSMITH_API_KEY", "LANGCHAIN_API_KEY"),
    )
    langsmith_endpoint: str = Field(
        default="https://api.smith.langchain.com",
        validation_alias=AliasChoices("LANGSMITH_ENDPOINT", "LANGCHAIN_ENDPOINT"),
    )
    langsmith_project: str = Field(
        default="default",
        validation_alias=AliasChoices("LANGSMITH_PROJECT", "LANGCHAIN_PROJECT"),
    )
    cors_origins: str = Field(
        default="http://localhost:5173,http://127.0.0.1:5173,https://iit-bhu-hackathon.vercel.app"
    )
    allow_reviewer_self_signup: bool = Field(default=False)
    reviewer_session_ttl_hours: int = Field(default=12, ge=1, le=168)
    rag_embedding_model: str = Field(default="gemini-embedding-001", pattern=r"^[A-Za-z0-9._-]+$")
    rag_generation_model: str = Field(default="gemini-3.5-flash-lite", pattern=r"^[A-Za-z0-9._-]+$")
    rag_chunk_size: int = Field(default=1200, ge=100)
    rag_chunk_overlap: int = Field(default=150, ge=0)
    rag_max_upload_bytes: int = Field(default=20 * 1024 * 1024, ge=1)
    rag_embedding_batch_size: int = Field(default=64, ge=1, le=100)
    rag_retrieval_min_similarity: float = Field(default=0.55, ge=-1.0, le=1.0)

    model_config = SettingsConfigDict(
        env_file=Path(__file__).resolve().parents[2] / ".env",
        env_file_encoding="utf-8",
        extra="ignore",
        populate_by_name=True,
    )

    @model_validator(mode="after")
    def validate_rag_chunk_settings(self) -> "Settings":
        if self.rag_chunk_overlap >= self.rag_chunk_size:
            raise ValueError("RAG_CHUNK_OVERLAP must be less than RAG_CHUNK_SIZE")
        if self.langsmith_tracing:
            if not self.langsmith_api_key or not self.langsmith_api_key.get_secret_value().strip():
                raise ValueError(
                    "LANGSMITH_API_KEY (or LANGCHAIN_API_KEY) is required when tracing is enabled"
                )
            if not self.langsmith_endpoint.strip() or not self.langsmith_project.strip():
                raise ValueError("LangSmith endpoint and project must not be empty")
        return self


@lru_cache
def get_settings() -> Settings:
    return Settings()
