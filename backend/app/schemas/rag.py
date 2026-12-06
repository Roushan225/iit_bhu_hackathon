from typing import Literal
from uuid import UUID

from pydantic import BaseModel, Field, field_validator


class IngestResponse(BaseModel):
    document_id: UUID
    filename: str
    chunk_count: int
    status: Literal["ingested", "already_ingested"]


class DependencyHealth(BaseModel):
    configured: bool
    available: bool


class RagHealthResponse(BaseModel):
    status: Literal["ready", "degraded"]
    upload_dependencies: DependencyHealth
    embedding_provider: DependencyHealth
    vector_database: DependencyHealth
    vector_extension_available: bool
    schema_ready: bool


class RetrievalRequest(BaseModel):
    question: str = Field(min_length=1, max_length=4000)
    top_k: int = Field(default=5, ge=1, le=10)

    @field_validator("question")
    @classmethod
    def question_must_not_be_blank(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("question must not be empty")
        return value


class RetrievedChunk(BaseModel):
    document_id: UUID
    filename: str
    chunk_index: int
    page_number: int | None
    chunk_text: str
    similarity_score: float


class RetrievalTimings(BaseModel):
    embedding_generation_ms: float
    database_search_ms: float
    total_retrieval_ms: float


class RetrievalResponse(BaseModel):
    question: str
    top_k: int
    results: list[RetrievedChunk]
    timings: RetrievalTimings


class GenerationRequest(RetrievalRequest):
    """Generation uses the same question and top_k validation as retrieval."""


class GenerationSource(BaseModel):
    source_label: str
    document_id: UUID
    filename: str
    chunk_index: int
    page_number: int | None
    similarity_score: float


class GenerationTimings(BaseModel):
    retrieval_latency_ms: float
    generation_latency_ms: float
    total_pipeline_latency_ms: float


class GenerationResponse(BaseModel):
    question: str
    answer: str
    sources: list[GenerationSource]
    timings: GenerationTimings
