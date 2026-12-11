from __future__ import annotations

import asyncio
import hashlib
import uuid
from dataclasses import replace
from pathlib import PurePosixPath

from app.guardrails.input import prepare_evidence
from app.guardrails.privacy import redact_sensitive
from app.schemas.rag import RetrievedChunk
from app.core.config import RAG_EMBEDDING_DIMENSIONS, Settings
from app.services.rag.documents import (
    DocumentChunk,
    DocumentExtractionError,
    chunk_document,
    extract_document,
    identify_document_type,
)
from app.services.rag.embeddings import generate_embeddings_async
from app.services.rag.repository import find_document_by_hash, save_document


class UploadValidationError(ValueError):
    """The upload is empty, unsupported, or too large."""


async def ingest_upload(filename: str | None, data: bytes, settings: Settings) -> dict[str, object]:
    safe_filename = PurePosixPath((filename or "").replace("\\", "/")).name
    safe_filename = "".join(char for char in safe_filename if char.isprintable()).strip()
    if not safe_filename:
        raise UploadValidationError("A filename is required")
    if len(safe_filename) > 255:
        raise UploadValidationError("The filename must be 255 characters or fewer")
    if not data:
        raise UploadValidationError("The uploaded file is empty")
    if len(data) > settings.rag_max_upload_bytes:
        raise UploadValidationError("The uploaded file exceeds the configured size limit")

    try:
        document_type = identify_document_type(safe_filename, data)
    except DocumentExtractionError as exc:
        raise UploadValidationError(str(exc)) from exc

    digest = hashlib.sha256(data).hexdigest()
    existing = await asyncio.to_thread(
        find_document_by_hash,
        digest,
        settings.rag_embedding_model,
        RAG_EMBEDDING_DIMENSIONS,
    )
    if existing:
        return {
            "document_id": existing["id"],
            "filename": redact_sensitive(existing["filename"]).text,
            "chunk_count": existing["chunk_count"],
            "status": "already_ingested",
        }

    pages, page_count = await asyncio.to_thread(extract_document, document_type, data)
    chunks: list[DocumentChunk] = await asyncio.to_thread(
        chunk_document, pages, settings.rag_chunk_size, settings.rag_chunk_overlap
    )
    if not chunks:
        raise DocumentExtractionError("No text chunks could be created from the document")

    document_id = uuid.uuid4()
    safe_filename = redact_sensitive(safe_filename).text
    evidence = prepare_evidence(
        RetrievedChunk(document_id=document_id, filename=safe_filename, chunk_index=index,
                       page_number=chunk.page_number, chunk_text=chunk.content, similarity_score=1.0)
        for index, chunk in enumerate(chunks)
    )
    chunks = [replace(chunks[item.chunk_index], content=item.chunk_text) for item in evidence.chunks]
    if not chunks:
        raise UploadValidationError("The document contains no usable text after safety screening")
    embeddings = await generate_embeddings_async([chunk.content for chunk in chunks], settings)
    content_types = {
        "pdf": "application/pdf",
        "docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "txt": "text/plain",
    }
    try:
        await asyncio.to_thread(
            save_document,
            document_id=document_id,
            filename=safe_filename,
            content_sha256=digest,
            content_type=content_types[document_type],
            file_size_bytes=len(data),
            page_count=page_count,
            embedding_model=settings.rag_embedding_model,
            embedding_dimensions=RAG_EMBEDDING_DIMENSIONS,
            chunks=chunks,
            embeddings=embeddings,
        )
    except Exception:
        # The unique digest constraint also protects concurrent identical uploads.
        existing = await asyncio.to_thread(
            find_document_by_hash,
            digest,
            settings.rag_embedding_model,
            RAG_EMBEDDING_DIMENSIONS,
        )
        if existing:
            return {
                "document_id": existing["id"],
                "filename": redact_sensitive(existing["filename"]).text,
                "chunk_count": existing["chunk_count"],
                "status": "already_ingested",
            }
        raise

    return {
        "document_id": document_id,
        "filename": safe_filename,
        "chunk_count": len(chunks),
        "status": "ingested",
    }
