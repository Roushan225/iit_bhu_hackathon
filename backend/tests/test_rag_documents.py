import unittest

from app.services.rag.documents import ExtractedPage, chunk_document


class RagDocumentTests(unittest.TestCase):
    def test_chunking_respects_limit_and_keeps_source_page(self) -> None:
        pages = [
            ExtractedPage(1, "The purchasing policy requires approval. Vendors must submit a quote."),
            ExtractedPage(2, "The finance team checks the budget before purchase."),
        ]

        chunks = chunk_document(pages, chunk_size=32, chunk_overlap=6)

        self.assertTrue(chunks)
        self.assertTrue(all(len(chunk.content) <= 32 for chunk in chunks))
        self.assertEqual({chunk.page_number for chunk in chunks}, {1, 2})
        self.assertEqual([chunk.chunk_index for chunk in chunks], list(range(len(chunks))))


if __name__ == "__main__":
    unittest.main()
