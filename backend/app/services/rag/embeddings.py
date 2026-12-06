from __future__ import annotations

import asyncio
from http.client import HTTPException as HttpProtocolError
import json
import math
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

from app.core.config import RAG_EMBEDDING_DIMENSIONS, Settings


class EmbeddingProviderError(RuntimeError):
    """An embedding API failure with a safe, non-sensitive public message."""


def _embed_batch(
    texts: list[str], settings: Settings, task_type: str = "RETRIEVAL_DOCUMENT"
) -> list[list[float]]:
    key = settings.gemini_api_key
    if not key or not key.get_secret_value():
        raise EmbeddingProviderError("GEMINI_API_KEY is not configured")

    requests = [
        {
            "model": f"models/{settings.rag_embedding_model}",
            "content": {"parts": [{"text": text}]},
            "taskType": task_type,
            "outputDimensionality": RAG_EMBEDDING_DIMENSIONS,
        }
        for text in texts
    ]
    url = (
        "https://generativelanguage.googleapis.com/v1beta/models/"
        f"{settings.rag_embedding_model}:batchEmbedContents"
    )
    request = Request(
        url,
        data=json.dumps({"requests": requests}).encode("utf-8"),
        headers={"Content-Type": "application/json", "x-goog-api-key": key.get_secret_value()},
        method="POST",
    )
    try:
        with urlopen(request, timeout=30) as response:
            payload = json.loads(response.read())
    except HTTPError as exc:
        raise EmbeddingProviderError(f"Gemini embedding request failed (HTTP {exc.code})") from exc
    except (URLError, TimeoutError, OSError, HttpProtocolError, ValueError) as exc:
        raise EmbeddingProviderError("Gemini embedding service is unavailable") from exc

    try:
        values = [item["values"] for item in payload["embeddings"]]
        if len(values) != len(texts):
            raise ValueError("Embedding count mismatch")
        vectors = [[float(value) for value in vector] for vector in values]
        if any(
            len(vector) != RAG_EMBEDDING_DIMENSIONS
            or not all(math.isfinite(value) for value in vector)
            for vector in vectors
        ):
            raise ValueError("Unexpected embedding dimensions")
        normalized: list[list[float]] = []
        for vector in vectors:
            norm = math.sqrt(sum(value * value for value in vector))
            if not math.isfinite(norm) or norm == 0:
                raise ValueError("Invalid embedding norm")
            normalized.append([value / norm for value in vector])
        return normalized
    except (KeyError, TypeError, ValueError) as exc:
        raise EmbeddingProviderError("Gemini returned an invalid embedding response") from exc


def generate_embeddings(
    texts: list[str], settings: Settings, task_type: str = "RETRIEVAL_DOCUMENT"
) -> list[list[float]]:
    vectors: list[list[float]] = []
    batch_size = settings.rag_embedding_batch_size
    for start in range(0, len(texts), batch_size):
        vectors.extend(_embed_batch(texts[start : start + batch_size], settings, task_type))
    return vectors


async def generate_embeddings_async(texts: list[str], settings: Settings) -> list[list[float]]:
    return await asyncio.to_thread(generate_embeddings, texts, settings)


async def generate_query_embedding_async(question: str, settings: Settings) -> list[float]:
    """Embed a search question with Gemini's retrieval-query task type."""
    vectors = await asyncio.to_thread(generate_embeddings, [question], settings, "RETRIEVAL_QUERY")
    return vectors[0]
