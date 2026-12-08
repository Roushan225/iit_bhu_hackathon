from __future__ import annotations

import io
import re
import shutil
import zipfile
from dataclasses import dataclass
from typing import Literal

DocumentType = Literal["pdf", "docx", "txt"]


class DocumentExtractionError(ValueError):
    """The uploaded file could not be safely read as a supported document."""


class DocumentDependencyError(RuntimeError):
    """A required parser package is unavailable."""


@dataclass(frozen=True)
class ExtractedPage:
    page_number: int | None
    text: str


@dataclass(frozen=True)
class DocumentChunk:
    chunk_index: int
    page_number: int | None
    content: str


def identify_document_type(filename: str, data: bytes) -> DocumentType:
    suffix = filename.rsplit(".", 1)[-1].lower() if "." in filename else ""
    if suffix not in {"pdf", "docx", "txt"}:
        raise DocumentExtractionError("Unsupported file type. Upload a PDF, DOCX, or TXT file.")
    if suffix == "pdf" and not data.startswith(b"%PDF-"):
        raise DocumentExtractionError("The file extension does not match a valid PDF document.")
    if suffix == "docx":
        try:
            with zipfile.ZipFile(io.BytesIO(data)) as archive:
                names = set(archive.namelist())
                if "[Content_Types].xml" not in names or "word/document.xml" not in names:
                    raise DocumentExtractionError("The file is not a valid DOCX document.")
        except (zipfile.BadZipFile, OSError) as exc:
            raise DocumentExtractionError("The file is not a valid DOCX document.") from exc
    if suffix == "txt":
        try:
            text = data.decode("utf-8-sig")
        except UnicodeDecodeError as exc:
            raise DocumentExtractionError("TXT files must use UTF-8 encoding.") from exc
        if "\x00" in text:
            raise DocumentExtractionError("The file is not valid UTF-8 text.")
    return suffix  # type: ignore[return-value]


def _clean_text(value: str) -> str:
    value = value.replace("\x00", " ").replace("\r\n", "\n").replace("\r", "\n")
    lines = [re.sub(r"[\t\u00a0 ]+", " ", line).strip() for line in value.split("\n")]
    return re.sub(r"\n{3,}", "\n\n", "\n".join(lines)).strip()


def _extract_pdf_pages(data: bytes) -> tuple[list[ExtractedPage], int]:
    from pypdf import PdfReader

    reader = PdfReader(io.BytesIO(data))
    page_texts = [_clean_text(page.extract_text() or "") for page in reader.pages]

    # Use OCR only for pages with no meaningful text so ordinary PDFs keep the
    # faster, higher-quality native text extraction path.
    pages_needing_ocr = [index for index, text in enumerate(page_texts) if len(text) < 30]
    if pages_needing_ocr:
        if not shutil.which("tesseract"):
            raise DocumentDependencyError(
                "Scanned PDF pages need OCR, but Tesseract is not installed or is not on PATH. "
                "Install it with `brew install tesseract` on macOS."
            )
        try:
            import pymupdf
        except ImportError as exc:
            raise DocumentDependencyError(
                "Scanned PDF pages need OCR, but PyMuPDF is not installed. "
                "Install backend dependencies with `uv pip install -r requirements.txt`."
            ) from exc

        try:
            pdf = pymupdf.open(stream=data, filetype="pdf")
            for index in pages_needing_ocr:
                page = pdf[index]
                textpage = page.get_textpage_ocr(language="eng", dpi=200, full=True)
                page_texts[index] = _clean_text(page.get_text("text", textpage=textpage))
        except Exception as exc:
            raise DocumentDependencyError(
                "OCR could not run. Check that Tesseract and its English language data are installed."
            ) from exc

    pages = [ExtractedPage(index, text) for index, text in enumerate(page_texts, start=1)]
    return pages, len(reader.pages)


def extract_document(document_type: DocumentType, data: bytes) -> tuple[list[ExtractedPage], int | None]:
    try:
        if document_type == "pdf":
            pages, page_count = _extract_pdf_pages(data)
        elif document_type == "docx":
            from docx import Document as OpenDocument
            from docx.oxml.ns import qn
            from docx.table import Table
            from docx.text.paragraph import Paragraph

            document = OpenDocument(io.BytesIO(data))
            content: list[str] = []
            for child in document.element.body.iterchildren():
                if child.tag == qn("w:p"):
                    paragraph = Paragraph(child, document)
                    if paragraph.text.strip():
                        content.append(paragraph.text)
                elif child.tag == qn("w:tbl"):
                    table = Table(child, document)
                    for row in table.rows:
                        cells = [" ".join(p.text for p in cell.paragraphs).strip() for cell in row.cells]
                        row_text = " | ".join(cell for cell in cells if cell)
                        if row_text:
                            content.append(row_text)
            pages = [ExtractedPage(None, _clean_text("\n".join(content)))]
            page_count = None
        else:
            text = data.decode("utf-8-sig")
            pages = [ExtractedPage(None, _clean_text(text))]
            page_count = None
    except ImportError as exc:
        raise DocumentDependencyError("A required document parser dependency is unavailable") from exc
    except Exception as exc:
        raise DocumentExtractionError(
            "The document could not be read. Check that it is not corrupt or encrypted."
        ) from exc

    if not any(page.text for page in pages):
        raise DocumentExtractionError("No extractable text was found in the document.")
    return pages, page_count


def _split_long_piece(text: str, limit: int) -> list[str]:
    words = text.split()
    pieces: list[str] = []
    current = ""
    for word in words:
        if len(word) > limit:
            if current:
                pieces.append(current)
                current = ""
            pieces.extend(word[start : start + limit] for start in range(0, len(word), limit))
            continue
        candidate = f"{current} {word}".strip()
        if len(candidate) > limit and current:
            pieces.append(current)
            current = word
        else:
            current = candidate
    if current:
        pieces.append(current)
    return pieces


def _overlap_tail(text: str, overlap: int) -> str:
    if overlap <= 0:
        return ""
    if len(text) <= overlap:
        return text
    tail = text[-overlap:]
    first_space = tail.find(" ")
    return tail[first_space + 1 :] if first_space >= 0 else tail


def chunk_document(pages: list[ExtractedPage], chunk_size: int, chunk_overlap: int) -> list[DocumentChunk]:
    if chunk_size < 1 or chunk_overlap < 0 or chunk_overlap >= chunk_size:
        raise ValueError("Invalid chunk size or overlap configuration")

    chunks: list[DocumentChunk] = []
    for page in pages:
        if not page.text:
            continue
        paragraphs = [part.strip() for part in re.split(r"\n\s*\n", page.text) if part.strip()]
        units: list[str] = []
        for paragraph in paragraphs:
            for sentence in re.split(r"(?<=[.!?])\s+", paragraph):
                sentence = sentence.strip()
                if sentence:
                    units.extend(_split_long_piece(sentence, chunk_size) if len(sentence) > chunk_size else [sentence])

        current = ""
        for unit in units:
            candidate = f"{current}\n{unit}".strip() if current else unit
            if len(candidate) <= chunk_size:
                current = candidate
                continue
            if current:
                chunks.append(DocumentChunk(len(chunks), page.page_number, current))
                overlap = _overlap_tail(current, chunk_overlap)
                candidate = f"{overlap} {unit}".strip() if overlap else unit
                current = candidate if len(candidate) <= chunk_size else unit
            else:
                current = unit
        if current:
            chunks.append(DocumentChunk(len(chunks), page.page_number, current))
    return chunks
