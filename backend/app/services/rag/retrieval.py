from __future__ import annotations

import asyncio
from time import perf_counter
from typing import Any

import logfire
from pydantic import ValidationError

from app.core.config import Settings
from app.guardrails.input import EvidenceResult, prepare_evidence
from app.guardrails.runtime import screen_model_text
from app.schemas.rag import RetrievedChunk
from app.services.rag.embeddings import generate_query_embedding_async
from app.services.rag.repository import search_chunks


def prepare_matches(matches: list[dict[str, Any]]) -> EvidenceResult:
    chunks = []
    for match in matches:
        try:
            chunks.append(RetrievedChunk.model_validate(match))
        except ValidationError:
            continue
    return prepare_evidence(chunks)


async def retrieve_chunks(
    question: str, *, top_k: int, settings: Settings
) -> dict[str, Any]:
    """Embed a question and return its nearest stored chunks with stage timings."""
    question = screen_model_text(question)
    with logfire.span("rag.retrieve", top_k=top_k) as span:
        total_started = perf_counter()
        outcome = "failure"
        try:
            embedding_started = perf_counter()
            query_embedding = await generate_query_embedding_async(question, settings)
            embedding_ms = (perf_counter() - embedding_started) * 1000
            span.set_attribute("embedding_generation_ms", round(embedding_ms, 2))

            search_started = perf_counter()
            matches = await asyncio.to_thread(
                search_chunks,
                query_embedding,
                top_k=top_k,
                min_similarity=settings.rag_retrieval_min_similarity,
            )
            search_ms = (perf_counter() - search_started) * 1000
            span.set_attribute("matches_count", len(matches))
            span.set_attribute("database_search_ms", round(search_ms, 2))
            evidence = prepare_matches(matches)
            outcome = "success"

            return {
                "results": [chunk.model_dump() for chunk in evidence.chunks],
                "timings": {
                    "embedding_generation_ms": round(embedding_ms, 2),
                    "database_search_ms": round(search_ms, 2),
                    "total_retrieval_ms": round((perf_counter() - total_started) * 1000, 2),
                },
            }
        finally:
            span.set_attribute("total_retrieval_ms", round((perf_counter() - total_started) * 1000, 2))
            span.set_attribute("outcome", outcome)
