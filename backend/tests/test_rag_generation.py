import unittest
from contextlib import contextmanager
from types import SimpleNamespace
from unittest.mock import AsyncMock, patch

from app.core.config import Settings
from app.services.rag.generation import ABSTENTION_ANSWER, generate_answer
from app.services.rag.retrieval import retrieve_chunks


def capture_spans(records):
    class Span:
        def __init__(self, attributes):
            self.attributes = attributes

        def set_attribute(self, key, value):
            self.attributes[key] = value

    @contextmanager
    def span(name, **attributes):
        record = {"name": name, **attributes}
        records.append(record)
        yield Span(record)

    return span


class RagGenerationTests(unittest.IsolatedAsyncioTestCase):
    async def test_generation_span_records_elapsed_and_success_status(self) -> None:
        records = []
        match = {
            "document_id": "00000000-0000-0000-0000-000000000001",
            "filename": "policy.pdf",
            "chunk_index": 0,
            "page_number": 1,
            "chunk_text": "Supplier onboarding requires registration.",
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
            patch("app.services.rag.generation.logfire.span", side_effect=capture_spans(records)),
            patch("app.services.rag.generation.retrieve_chunks", new=AsyncMock(return_value=retrieval)),
            patch("app.services.rag.generation._generate_with_gateway", new=AsyncMock(return_value="Supplier onboarding requires registration [S1].")),
        ):
            await generate_answer("What does the policy say about supplier onboarding?", top_k=2, settings=Settings())

        self.assertEqual(records[0]["outcome"], "success")
        self.assertGreaterEqual(records[0]["total_pipeline_latency_ms"], 0)

    async def test_generation_span_records_elapsed_and_failure_status_for_retrieval_error(self) -> None:
        records = []
        with (
            patch("app.services.rag.generation.logfire.span", side_effect=capture_spans(records)),
            patch(
                "app.services.rag.generation.retrieve_chunks",
                new=AsyncMock(side_effect=RuntimeError("synthetic retrieval failure")),
            ),
        ):
            with self.assertRaisesRegex(RuntimeError, "synthetic retrieval failure"):
                await generate_answer("What does the policy say about supplier onboarding?", top_k=2, settings=Settings())

        self.assertEqual(records[0]["outcome"], "failure")
        self.assertGreaterEqual(records[0]["total_pipeline_latency_ms"], 0)

    async def test_generation_span_records_elapsed_and_failure_status_for_provider_error(self) -> None:
        records = []
        retrieval = {
            "results": [{
                "document_id": "00000000-0000-0000-0000-000000000001",
                "filename": "policy.pdf",
                "chunk_index": 0,
                "page_number": 1,
                "chunk_text": "Supplier onboarding requires registration.",
                "similarity_score": 0.91,
            }],
            "timings": {
                "embedding_generation_ms": 1.0,
                "database_search_ms": 1.0,
                "total_retrieval_ms": 2.0,
            },
        }
        with (
            patch("app.services.rag.generation.logfire.span", side_effect=capture_spans(records)),
            patch("app.services.rag.generation.retrieve_chunks", new=AsyncMock(return_value=retrieval)),
            patch(
                "app.services.rag.generation._generate_with_gateway",
                new=AsyncMock(side_effect=RuntimeError("synthetic provider failure")),
            ),
        ):
            with self.assertRaisesRegex(RuntimeError, "synthetic provider failure"):
                await generate_answer("What does the policy say about supplier onboarding?", top_k=2, settings=Settings())

        self.assertEqual(records[0]["outcome"], "failure")
        self.assertGreaterEqual(records[0]["total_pipeline_latency_ms"], 0)


class RagRetrievalInstrumentationTests(unittest.IsolatedAsyncioTestCase):
    async def test_retrieval_span_records_elapsed_and_success_status(self) -> None:
        records = []
        with (
            patch("app.services.rag.retrieval.logfire.span", side_effect=capture_spans(records)),
            patch(
                "app.services.rag.retrieval.generate_query_embedding_async",
                new=AsyncMock(return_value=[0.1, 0.2]),
            ),
            patch("app.services.rag.retrieval.search_chunks", return_value=[]),
        ):
            await retrieve_chunks("Synthetic question", top_k=2, settings=Settings())

        self.assertEqual(records[0]["outcome"], "success")
        self.assertGreaterEqual(records[0]["total_retrieval_ms"], 0)

    async def test_retrieval_span_records_elapsed_and_failure_status(self) -> None:
        records = []
        with (
            patch("app.services.rag.retrieval.logfire.span", side_effect=capture_spans(records)),
            patch(
                "app.services.rag.retrieval.generate_query_embedding_async",
                new=AsyncMock(side_effect=RuntimeError("synthetic embedding failure")),
            ),
        ):
            with self.assertRaisesRegex(RuntimeError, "synthetic embedding failure"):
                await retrieve_chunks("Synthetic question", top_k=2, settings=Settings())

        self.assertEqual(records[0]["outcome"], "failure")
        self.assertGreaterEqual(records[0]["total_retrieval_ms"], 0)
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
            patch("app.services.rag.generation.get_llm_gateway") as get_gateway,
        ):
            result = await generate_answer("What does the policy say about quotes?", top_k=5, settings=Settings())

        get_gateway.assert_not_called()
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
        gateway = SimpleNamespace(complete_text=AsyncMock(return_value="Quotes require approval [S1]."))
        with (
            patch("app.services.rag.generation.retrieve_chunks", new=AsyncMock(return_value=retrieval)),
            patch("app.services.rag.generation.get_llm_gateway", return_value=gateway),
        ):
            result = await generate_answer("What does the policy say about quotes?", top_k=5, settings=Settings())

        gateway.complete_text.assert_awaited_once()
        self.assertEqual(gateway.complete_text.await_args.kwargs["model"], "gpt-oss-120b")
        self.assertEqual(result["answer"], "Quotes require approval [S1].")
        self.assertEqual(result["sources"][0]["source_label"], "S1")
        self.assertEqual(result["sources"][0]["filename"], "policy.pdf")

    async def test_falls_back_to_direct_gemini_when_litellm_unconfigured(self) -> None:
        from pydantic import SecretStr

        match = {
            "document_id": "00000000-0000-0000-0000-000000000001",
            "filename": "policy.pdf",
            "chunk_index": 0,
            "page_number": 1,
            "chunk_text": "Two competitive quotes are required.",
            "similarity_score": 0.92,
        }
        retrieval = {
            "results": [match],
            "timings": {
                "embedding_generation_ms": 1.0,
                "database_search_ms": 1.0,
                "total_retrieval_ms": 2.0,
            },
        }
        settings = Settings(
            _env_file=None,
            litellm_master_key=None,
            gemini_api_key=SecretStr("test-gemini-key"),
        )
        with (
            patch("app.services.rag.generation.retrieve_chunks", new=AsyncMock(return_value=retrieval)),
            patch(
                "app.services.rag.generation._generate_with_gemini_direct_sync",
                return_value="Two competitive quotes are required [S1].",
            ) as direct_gemini,
        ):
            result = await generate_answer("How many quotes are required?", top_k=5, settings=settings)

        direct_gemini.assert_called_once()
        self.assertEqual(result["answer"], "Two competitive quotes are required [S1].")
        self.assertEqual(result["sources"][0]["source_label"], "S1")

    async def test_structured_multiline_chunk_strips_wrapper_and_answers(self) -> None:
        from pydantic import SecretStr

        match = {
            "document_id": "00000000-0000-0000-0000-000000000002",
            "filename": "candidate_resume.docx",
            "chunk_index": 1,
            "page_number": 1,
            "chunk_text": (
                "EDUCATION\n"
                "B.Tech in Computer Science\n"
                "TECHNICAL SKILLS\n"
                "Languages: Python, TypeScript, SQL\n"
                "Frontend: React 18, Vite"
            ),
            "similarity_score": 0.72,
        }
        retrieval = {
            "results": [match],
            "timings": {
                "embedding_generation_ms": 1.0,
                "database_search_ms": 1.0,
                "total_retrieval_ms": 2.0,
            },
        }
        settings = Settings(
            _env_file=None,
            litellm_master_key=None,
            gemini_api_key=SecretStr("test-gemini-key"),
        )
        with (
            patch("app.services.rag.generation.retrieve_chunks", new=AsyncMock(return_value=retrieval)) as mock_retrieve,
            patch(
                "app.services.rag.generation._generate_with_gemini_direct_sync",
                return_value="Languages: Python, TypeScript, SQL [S1].",
            ) as direct_gemini,
        ):
            result = await generate_answer(
                "In the uploaded documents: What skills are listed?", top_k=5, settings=settings
            )

        mock_retrieve.assert_awaited_once_with("What skills are listed?", top_k=5, settings=settings)
        prompt_sent = direct_gemini.call_args.args[0]
        self.assertIn("Languages: Python, TypeScript, SQL", prompt_sent)
        self.assertEqual(result["answer"], "Languages: Python, TypeScript, SQL [S1].")
        self.assertEqual(result["sources"][0]["filename"], "candidate_resume.docx")

    async def test_wrapped_bullet_and_double_period_citation_ground_cleanly(self) -> None:
        from pydantic import SecretStr

        match = {
            "document_id": "00000000-0000-0000-0000-000000000003",
            "filename": "candidate_resume.pdf",
            "chunk_index": 0,
            "page_number": 1,
            "chunk_text": (
                "A C H I E V E M E N T S\n"
                "• Top 10 Finalist — national\nlevel engineering event.\n"
                "CGPA: 9.27 / 10 · Data Structures, Theory of\nComputation"
            ),
            "similarity_score": 0.78,
        }
        retrieval = {
            "results": [match],
            "timings": {
                "embedding_generation_ms": 1.0,
                "database_search_ms": 1.0,
                "total_retrieval_ms": 2.0,
            },
        }
        settings = Settings(
            _env_file=None,
            litellm_master_key=None,
            gemini_api_key=SecretStr("test-gemini-key"),
        )
        with (
            patch("app.services.rag.generation.retrieve_chunks", new=AsyncMock(return_value=retrieval)),
            patch(
                "app.services.rag.generation._generate_with_gemini_direct_sync",
                return_value=(
                    "• Top 10 Finalist — national level engineering event. [S1]. "
                    "CGPA: 9.27 / 10 · Data Structures, Theory of Computation [S1]."
                ),
            ),
        ):
            result = await generate_answer(
                "In the uploaded documents: What is his CGPA and achievements?", top_k=5, settings=settings
            )

        self.assertNotEqual(result["answer"], ABSTENTION_ANSWER)
        self.assertIn("CGPA: 9.27 / 10 · Data Structures, Theory of Computation [S1].", result["answer"])
        self.assertEqual(result["sources"][0]["filename"], "candidate_resume.pdf")

    async def test_ambiguous_single_term_asks_grounded_clarification(self) -> None:
        from pydantic import SecretStr

        match = {
            "document_id": "00000000-0000-0000-0000-000000000004",
            "filename": "student_resume.pdf",
            "chunk_index": 0,
            "page_number": 1,
            "chunk_text": "SOMENATH GORAI\nLanguages: Python, TypeScript\nBrainware University",
            "similarity_score": 0.58,
        }
        retrieval = {
            "results": [match],
            "timings": {
                "embedding_generation_ms": 1.0,
                "database_search_ms": 1.0,
                "total_retrieval_ms": 2.0,
            },
        }
        settings = Settings(
            _env_file=None,
            litellm_master_key=None,
            gemini_api_key=SecretStr("test-gemini-key"),
        )
        clarification_text = (
            'Exactly what do you mean by "name"? Are you referring to:\n'
            "- **Student name**: Somenath Gorai\n"
            "- **Programming language name**: Python, TypeScript\n"
            "- **University name**: Brainware University\n"
            "- **Something else** — please specify your exact question."
        )
        with (
            patch("app.services.rag.generation.retrieve_chunks", new=AsyncMock(return_value=retrieval)),
            patch(
                "app.services.rag.generation._generate_with_gemini_direct_sync",
                return_value=clarification_text,
            ) as direct_gemini,
        ):
            result = await generate_answer("In the uploaded documents: name?", top_k=5, settings=settings)

        direct_gemini.assert_called_once()
        self.assertIn('Exactly what do you mean by "name"?', result["answer"])
        self.assertEqual(result["sources"], [])


if __name__ == "__main__":
    unittest.main()
