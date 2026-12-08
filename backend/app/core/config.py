from functools import lru_cache

from pydantic import Field, SecretStr, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

RAG_EMBEDDING_DIMENSIONS = 768


class Settings(BaseSettings):
    database_url: str | None = Field(default=None, repr=False)
    gemini_api_key: SecretStr | None = Field(default=None, repr=False)
    rag_api_token: SecretStr | None = Field(default=None, repr=False)
    cors_origins: str = Field(default="http://localhost:5173,http://127.0.0.1:5173")
    rag_embedding_model: str = Field(default="gemini-embedding-001", pattern=r"^[A-Za-z0-9._-]+$")
    rag_generation_model: str = Field(default="gemini-3.5-flash-lite", pattern=r"^[A-Za-z0-9._-]+$")
    rag_chunk_size: int = Field(default=1200, ge=100)
    rag_chunk_overlap: int = Field(default=150, ge=0)
    rag_max_upload_bytes: int = Field(default=20 * 1024 * 1024, ge=1)
    rag_embedding_batch_size: int = Field(default=64, ge=1, le=100)
    rag_retrieval_min_similarity: float = Field(default=0.55, ge=-1.0, le=1.0)

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @model_validator(mode="after")
    def validate_rag_chunk_settings(self) -> "Settings":
        if self.rag_chunk_overlap >= self.rag_chunk_size:
            raise ValueError("RAG_CHUNK_OVERLAP must be less than RAG_CHUNK_SIZE")
        return self


@lru_cache
def get_settings() -> Settings:
    return Settings()
