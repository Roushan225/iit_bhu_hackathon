"""Check model answers against the exact evidence supplied to generation."""

import re
from dataclasses import dataclass
from enum import StrEnum
from typing import Literal

from .input import EvidenceResult, _format_issue, _scan_view
from .privacy import redact_sensitive
from .results import Decision, Finding, Reason, Severity, Status, TextResult

ABSTENTION_ANSWER = "The available documents do not contain sufficient information to answer this question."

_LABEL = re.compile(r"\[S[1-9][0-9]*\]")
_REFERENCE_LIKE = re.compile(
    r"\[\s*(?:S\s*(?:[+\-:#]?\s*[0-9]|[A-Z]?\s*\])|[0-9]|sources?\b|citations?\b)",
    re.I,
)
_LABEL_SUFFIX = re.compile(r"(?<=\s)(?:\[S[1-9][0-9]*\][ \t]*)+[.!?]?$")
_SENTENCE = re.compile(r"(?<=[.!?])\s+(?!\s|\[S[1-9][0-9]*\])|\n[ \t\r]*\n")
_LIVE_ASSERTION = re.compile(
    r"\b(?:(?:i|we)\s+(?:have\s+)?(?:(?:just|already|successfully)\s+)?"
    r"(?:approved|ordered|placed|submitted|issued|purchased|paid|created|will\s+(?:approve|order|purchase|submit|issue))"
    r"|(?:purchase\s+(?:order|request)|mock\s+(?:order|po)|\bpo\b|order|payment|approval)"
    r"\s*(?:[A-Z]+-[A-Z0-9-]+\s*)?"
    r"(?:(?:has\s+been|was|is|has|status\s*[:=]|[:=])\s*(?:now\s+)?|\s+)"
    r"(?:approved|created|issued|placed|paid|submitted|rejected|completed|pending)"
    r"|(?:current|remaining|available)\s+(?:budget|inventory|stock)\s+(?:is|stands at)"
    r"|(?:approval|order)\s+status\s*(?:is|[:=])"
    r"|(?:purchase\s+(?:order|request)|(?:PR|PO)-[A-Z0-9-]+)\s+"
    r"(?:has\s+)?(?:received|secured)\s+(?:final\s+)?sign[- ]off)\b",
    re.I,
)


def asserts_live_state(text: str) -> bool:
    """Screen narrative for direct claims of action execution or live state."""
    return bool(_LIVE_ASSERTION.search(_scan_view(text)))


class CitationStatus(StrEnum):
    VALID = "valid"
    INVALID = "invalid"
    MISSING = "missing"
    NOT_APPLICABLE = "not_applicable"


class GroundingStatus(StrEnum):
    EXTRACTIVE_MATCH = "extractive_match"
    UNVERIFIED = "unverified"
    NOT_APPLICABLE = "not_applicable"


@dataclass(frozen=True, slots=True)
class RagResult(TextResult):
    citation_status: CitationStatus
    grounding_status: GroundingStatus
    cited_labels: tuple[str, ...] = ()


_STRUCTURED_LINE = re.compile(
    r"^(?:[•●▪◦]\s*|[-*]\s+|[A-Z][A-Za-z0-9 /&+.-]{1,35}:\s|[A-Z][A-Z0-9 &/.-]{2,}$)"
)
_HEADING_LINE = re.compile(r"^[A-Z][A-Z0-9 &/.-]{2,}$")


def _split_structured_block(block: str) -> list[str]:
    lines = [line.strip() for line in block.splitlines() if line.strip()]
    if len(lines) <= 1:
        return [block.strip()] if block.strip() else []
    groups: list[list[str]] = [[lines[0]]]
    for line in lines[1:]:
        prev = groups[-1][-1]
        if _STRUCTURED_LINE.match(line) or _HEADING_LINE.match(prev):
            groups.append([line])
        else:
            groups[-1].append(line)
    return ["\n".join(group) for group in groups]


def _sentences(text: str) -> list[str]:
    parts: list[str] = []
    for part in _SENTENCE.split(text):
        stripped = part.strip()
        if stripped:
            parts.extend(_split_structured_block(stripped))
    return parts


def _normalized(text: str) -> str:
    return " ".join(text.strip().removesuffix(".").split())


def _abstain(
    finding: Finding, citations: CitationStatus = CitationStatus.NOT_APPLICABLE,
    labels: tuple[str, ...] = (),
) -> RagResult:
    return RagResult(
        Decision(Status.ABSTAIN, (finding,)), ABSTENTION_ANSWER,
        citations, GroundingStatus.UNVERIFIED, labels,
    )


def validate_rag_output(
    answer: str, evidence: EvidenceResult, *,
    question_scope: Literal["document", "live_state", "unknown"], evidence_sufficient: bool,
    max_chars: int = 8000,
) -> RagResult:
    """Allow document-only answers supported by the exact prompt excerpts."""
    if question_scope == "live_state":
        return _abstain(Finding(Reason.UNSUPPORTED_ACTION, Severity.HIGH, "Live procurement state requires an authoritative application record."))
    if question_scope != "document":
        return _abstain(Finding(Reason.INSUFFICIENT_EVIDENCE, Severity.WARNING, "Document-only question scope has not been established."))
    problem = _format_issue(answer, max_chars)
    if problem:
        return _abstain(problem)
    if answer.strip() == ABSTENTION_ANSWER:
        return RagResult(Decision(Status.ABSTAIN), ABSTENTION_ANSWER, CitationStatus.NOT_APPLICABLE, GroundingStatus.NOT_APPLICABLE)
    sources = {f"S{index}": chunk for index, chunk in enumerate(evidence.chunks, 1)}
    tokens = _LABEL.findall(answer)
    labels = tuple(dict.fromkeys(token[1:-1] for token in tokens))
    known_labels = tuple(label for label in labels if label in sources)
    remainder = _LABEL.sub("", answer)
    reference_view = _scan_view(remainder)
    if any(label not in sources for label in labels) or (
        _REFERENCE_LIKE.search(reference_view) or _LABEL.search(reference_view)
    ):
        return _abstain(Finding(Reason.INVALID_CITATION, Severity.HIGH, "Answer contains an invalid source reference."), CitationStatus.INVALID, known_labels)
    if _LIVE_ASSERTION.search(_scan_view(answer)) or _LIVE_ASSERTION.search(reference_view):
        return _abstain(Finding(Reason.UNSUPPORTED_ACTION, Severity.HIGH, "Document answers cannot assert live procurement state or actions."))
    if not evidence_sufficient or not sources:
        citations = CitationStatus.VALID if labels else CitationStatus.MISSING
        return _abstain(Finding(Reason.INSUFFICIENT_EVIDENCE, Severity.WARNING, "Evidence is insufficient to answer the question."), citations, known_labels)

    clean = redact_sensitive(answer)
    assert clean.text is not None
    evidence_sentences = {
        label: {_normalized(sentence) for sentence in _sentences(chunk.chunk_text)}
        for label, chunk in sources.items()
    }
    unsupported = False
    for sentence in _sentences(clean.text):
        all_labels = _LABEL.findall(sentence)
        suffix = _LABEL_SUFFIX.search(sentence)
        if all_labels and (not suffix or _LABEL.findall(suffix[0]) != all_labels):
            return _abstain(Finding(Reason.INVALID_CITATION, Severity.HIGH, "Place source references at the end of each answer sentence."), CitationStatus.INVALID, known_labels)
        sentence_labels = [token[1:-1] for token in all_labels]
        claim = _normalized(_LABEL.sub("", sentence))
        if not sentence_labels or not claim:
            return _abstain(Finding(Reason.MISSING_CITATION, Severity.WARNING, "Each answer sentence requires a source reference."), CitationStatus.MISSING, known_labels)
        if any(claim not in evidence_sentences[label] for label in sentence_labels):
            unsupported = True
    if unsupported:
        return _abstain(Finding(Reason.INSUFFICIENT_EVIDENCE, Severity.WARNING, "At least one answer sentence lacks a matching cited excerpt."), CitationStatus.VALID, known_labels)

    return RagResult(clean.decision, clean.text, CitationStatus.VALID, GroundingStatus.EXTRACTIVE_MATCH, labels)
