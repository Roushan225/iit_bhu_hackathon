-- Upgrade databases created with the original content-hash-only uniqueness rule.
ALTER TABLE public.rag_documents
    DROP CONSTRAINT IF EXISTS rag_documents_content_sha256_key;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conrelid = 'public.rag_documents'::regclass
          AND conname = 'uq_rag_documents_content_model_dimensions'
    ) THEN
        ALTER TABLE public.rag_documents
            ADD CONSTRAINT uq_rag_documents_content_model_dimensions
            UNIQUE (content_sha256, embedding_model, embedding_dimensions);
    END IF;
END;
$$;

CREATE INDEX IF NOT EXISTS ix_rag_chunks_embedding_hnsw
    ON public.rag_chunks USING hnsw (embedding extensions.vector_cosine_ops);
