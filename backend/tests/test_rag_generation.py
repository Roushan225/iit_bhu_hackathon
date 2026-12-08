import unittest
from unittest.mock import AsyncMock, patch

from app.core.config import Settings
from app.services.rag.generation import ABSTENTION_ANSWER, generate_answer


class RagGenerationTests(unittest.IsolatedAsyncioTestCase):
    async def test_empty_retrieval_abstains_without_calling_model(self) -> None:
        retrieval = {
            "results": [],
            "timings": {
                "embedding_generation_ms": 1.0,
                "database_search_ms": 1.0,
                "total_retrieval_ms": 2.0,
            },
        }
        with (
            patch("app.services.rag.generation.retrieve_chunks", new=AsyncMock(return_value=retrieval)),
            patch("app.services.rag.generation._generate_with_gemini") as generate,
        ):
            result = await generate_answer("Question?", top_k=5, settings=Settings())

        generate.assert_not_called()
        self.assertEqual(result["answer"], ABSTENTION_ANSWER)
        self.assertEqual(result["sources"], [])

    async def test_answer_includes_source_metadata_from_retrieval(self) -> None:
        match = {
            "document_id": "00000000-0000-0000-0000-000000000001",
            "filename": "policy.pdf",
            "chunk_index": 0,
            "page_number": 1,
            "chunk_text": "Quotes require approval.",
            "similarity_score": 0.91,
        }
        retrieval = {
            "results": [match],
            "timings": {
                "embedding_generation_ms": 1.0,
                "database_search_ms": 1.0,
                "total_retrieval_ms": 2.0,
            },
        }
        with (
            patch("app.services.rag.generation.retrieve_chunks", new=AsyncMock(return_value=retrieval)),
            patch("app.services.rag.generation._generate_with_gemini", return_value="Approval is required [S1]."),
        ):
            result = await generate_answer("Question?", top_k=5, settings=Settings())

        self.assertEqual(result["answer"], "Approval is required [S1].")
        self.assertEqual(result["sources"][0]["source_label"], "S1")
        self.assertEqual(result["sources"][0]["filename"], "policy.pdf")


if __name__ == "__main__":
    unittest.main()
