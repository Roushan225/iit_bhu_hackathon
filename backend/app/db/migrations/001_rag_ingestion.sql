-- Additive ingestion schema. Apply only after confirming the target DATABASE_URL.
-- The existing database must have extensions.vector enabled by app/db/init.sql.
CREATE TABLE IF NOT EXISTS public.rag_documents (
    id UUID PRIMARY KEY,
    filename VARCHAR(255) NOT NULL,
    content_sha256 CHAR(64) NOT NULL,
    content_type VARCHAR(127) NOT NULL,
    file_size_bytes BIGINT NOT NULL CHECK (file_size_bytes > 0),
    page_count INTEGER NULL CHECK (page_count IS NULL OR page_count >= 0),
    embedding_model VARCHAR(128) NOT NULL,
    embedding_dimensions INTEGER NOT NULL CHECK (embedding_dimensions = 768),
    chunk_count INTEGER NOT NULL CHECK (chunk_count > 0),
    status VARCHAR(32) NOT NULL CHECK (status = 'ingested'),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT uq_rag_documents_content_model_dimensions
        UNIQUE (content_sha256, embedding_model, embedding_dimensions)
);

CREATE TABLE IF NOT EXISTS public.rag_chunks (
    id UUID PRIMARY KEY,
    document_id UUID NOT NULL REFERENCES public.rag_documents(id),
    chunk_index INTEGER NOT NULL CHECK (chunk_index >= 0),
    page_number INTEGER NULL CHECK (page_number IS NULL OR page_number > 0),
    content TEXT NOT NULL,
    embedding extensions.vector(768) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT uq_rag_chunks_document_index UNIQUE (document_id, chunk_index)
);

CREATE INDEX IF NOT EXISTS ix_rag_chunks_document_id
    ON public.rag_chunks (document_id);

CREATE INDEX IF NOT EXISTS ix_rag_chunks_embedding_hnsw
    ON public.rag_chunks USING hnsw (embedding extensions.vector_cosine_ops);
