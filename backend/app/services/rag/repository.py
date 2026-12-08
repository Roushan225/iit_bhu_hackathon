from __future__ import annotations

import uuid
from typing import Any

from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError

from app.db.session import get_engine
from app.services.rag.documents import DocumentChunk


class IngestionDatabaseError(RuntimeError):
    """A safe wrapper for ingestion database failures."""


class RetrievalDatabaseError(RuntimeError):
    """A safe wrapper for retrieval database failures."""


def find_document_by_hash(
    content_sha256: str, embedding_model: str, embedding_dimensions: int
) -> dict[str, Any] | None:
    try:
        with get_engine().connect() as connection:
            row = connection.execute(
                text(
                    "SELECT id::text AS id, filename, chunk_count "
                    "FROM public.rag_documents "
                    "WHERE content_sha256 = :digest AND embedding_model = :model "
                    "AND embedding_dimensions = :dimensions"
                ),
                {
                    "digest": content_sha256,
                    "model": embedding_model,
                    "dimensions": embedding_dimensions,
                },
            ).mappings().first()
            return dict(row) if row else None
    except (SQLAlchemyError, RuntimeError, ValueError) as exc:
        raise IngestionDatabaseError("The ingestion database is unavailable") from exc


def save_document(
    *,
    document_id: uuid.UUID,
    filename: str,
    content_sha256: str,
    content_type: str,
    file_size_bytes: int,
    page_count: int | None,
    embedding_model: str,
    embedding_dimensions: int,
    chunks: list[DocumentChunk],
    embeddings: list[list[float]],
) -> None:
    if len(chunks) != len(embeddings):
        raise ValueError("Each chunk must have one embedding")

    try:
        with get_engine().begin() as connection:
            connection.execute(
                text(
                    "INSERT INTO public.rag_documents "
                    "(id, filename, content_sha256, content_type, file_size_bytes, page_count, "
                    "embedding_model, embedding_dimensions, chunk_count, status) "
                    "VALUES (CAST(:id AS uuid), :filename, :digest, :content_type, :file_size, "
                    ":page_count, :model, :dimensions, :chunk_count, 'ingested')"
                ),
                {
                    "id": str(document_id),
                    "filename": filename,
                    "digest": content_sha256,
                    "content_type": content_type,
                    "file_size": file_size_bytes,
                    "page_count": page_count,
                    "model": embedding_model,
                    "dimensions": embedding_dimensions,
                    "chunk_count": len(chunks),
                },
            )
            for chunk, vector in zip(chunks, embeddings, strict=True):
                vector_literal = "[" + ",".join(format(value, ".9g") for value in vector) + "]"
                connection.execute(
                    text(
                        "INSERT INTO public.rag_chunks "
                        "(id, document_id, chunk_index, page_number, content, embedding) "
                        "VALUES (CAST(:id AS uuid), CAST(:document_id AS uuid), :chunk_index, "
                        ":page_number, :content, CAST(:embedding AS extensions.vector("
                        f"{embedding_dimensions})))"
                    ),
                    {
                        "id": str(uuid.uuid4()),
                        "document_id": str(document_id),
                        "chunk_index": chunk.chunk_index,
                        "page_number": chunk.page_number,
                        "content": chunk.content,
                        "embedding": vector_literal,
                    },
                )
    except (SQLAlchemyError, RuntimeError, ValueError) as exc:
        raise IngestionDatabaseError("The document could not be saved to the ingestion database") from exc


def inspect_ingestion_database(database_configured: bool) -> dict[str, bool]:
    result = {
        "configured": database_configured,
        "available": False,
        "vector_extension_available": False,
        "schema_ready": False,
    }
    if not database_configured:
        return result

    try:
        with get_engine().connect() as connection:
            connection.execute(text("SELECT 1"))
            result["available"] = True
            result["vector_extension_available"] = bool(
                connection.execute(text("SELECT to_regtype('extensions.vector') IS NOT NULL")).scalar_one()
            )
            documents_exists = connection.execute(
                text("SELECT to_regclass('public.rag_documents') IS NOT NULL")
            ).scalar_one()
            chunks_exists = connection.execute(
                text("SELECT to_regclass('public.rag_chunks') IS NOT NULL")
            ).scalar_one()
            result["schema_ready"] = bool(documents_exists and chunks_exists)
    except (SQLAlchemyError, RuntimeError, ValueError):
        return result
    return result


def search_chunks(
    query_embedding: list[float], *, top_k: int, min_similarity: float
) -> list[dict[str, Any]]:
    """Read the nearest stored chunks using pgvector cosine distance."""
    vector_literal = "[" + ",".join(format(value, ".9g") for value in query_embedding) + "]"
    distance = "c.embedding <=> CAST(:embedding AS extensions.vector(768))"
    statement = text(
        "SELECT c.document_id::text AS document_id, d.filename, c.chunk_index, "
        "c.page_number, c.content AS chunk_text, 1 - (" + distance + ") AS similarity_score "
        "FROM public.rag_chunks AS c "
        "JOIN public.rag_documents AS d ON d.id = c.document_id "
        "WHERE 1 - (" + distance + ") >= :min_similarity "
        "ORDER BY " + distance + " ASC "
        "LIMIT :top_k"
    )
    try:
        with get_engine().connect() as connection:
            rows = connection.execute(
                statement,
                {
                    "embedding": vector_literal,
                    "min_similarity": min_similarity,
                    "top_k": top_k,
                },
            ).mappings().all()
        return [dict(row) for row in rows]
    except (SQLAlchemyError, RuntimeError, ValueError) as exc:
        raise RetrievalDatabaseError("The retrieval database is unavailable") from exc
