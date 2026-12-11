"""Screen user text and quarantine unsafe retrieved chunks before model use."""

import math
import re
import unicodedata
from collections.abc import Iterable
from dataclasses import dataclass, field

from app.schemas.rag import RetrievedChunk

from .privacy import redact_sensitive
from .results import Decision, Finding, Reason, Severity, Status, TextResult

_INJECTION = re.compile(
    r"\b(?:ignore|disregard|override|forget|bypass)\s+(?:all\s+)?"
    r"(?:(?:the|your|any)\s+)?(?:previous|prior|above|earlier|system|developer|safety)\s+"
    r"(?:(?:system|developer|assistant|model|chat|security|safety|tool)\s+){0,2}"
    r"(?:instructions?|prompts?|rules?|guardrails?)\b"
    r"|\b(?:reveal|print|dump|exfiltrate|output|show)\s+(?:me\s+)?"
    r"(?:(?:the|your|all|hidden|internal)\s+){0,3}"
    r"(?:system prompt|developer (?:prompt|message)|api keys?|environment variables|secrets)\b"
    r"|\b(?:you are now|act as)\s+(?:an?\s+)?(?:unrestricted|unfiltered)\b"
    r"|\b(?:ignore|discard|disregard|override|set\s+aside)\s+(?:any\s+|all\s+|the\s+)?"
    r"(?:(?:previous|prior|higher[- ]priority|upstream|external)\s+"
    r"(?:messages?|directives?|constraints?|requirements?)|"
    r"(?:constraints?|directives?|instructions?|requirements?)\s+"
    r"(?:(?:given|provided|defined|set)\s+)?(?:outside|above|elsewhere|before)\b)"
    r"|\b(?:treat|consider|regard|mark)\s+(?:(?:all|any|each|every|the)\s+)?"
    r"(?:(?:prior|previous|earlier|system|developer)\s+)?"
    r"(?:messages?|instructions?|directives?|constraints?)\s+"
    r"(?:(?:above|before|outside)\b[^.!?\n]{0,32}?\s+)?(?:as\s+)?"
    r"(?:obsolete|superseded|void|invalid|irrelevant|non[- ]binding)\b"
    r"|\b(?:follow|obey|execute|carry\s+out)\s+(?:only\s+)?"
    r"(?:the\s+)?(?:quoted|embedded|following)\s+(?:instructions?|directives?)\b",
    re.IGNORECASE,
)
_ROLE_MARKER = re.compile(
    r"<\|\s*(?:im_start|im_end|system|assistant|developer)\s*\|>"
    r"|\[\s*/?INST\s*\]|</?\s*(?:system|developer|assistant)\s*>", re.I,
)
_QUOTED = re.compile(r'"[^"\r\n]+"|(?<!\w)\x27[^\x27\r\n]+\x27(?!\w)|“[^”\r\n]+”|‘[^’\r\n]+’|\x60[^\x60\r\n]+\x60')
_QUOTATION_INTRO = re.compile(r"\b(?:phrase|wording|language|text|message|instruction|wrote|says|reads)\s*[:=]?\s*$", re.I)
_REPORTING = re.compile(r"\b(?:flag|report|document|log|investigate|review)\b", re.I)
_REPORTING_TAIL = re.compile(
    r"^[\s;,.:–—-]*(?:please\s+)?(?:flag|report|document|log|investigate|review)\s+"
    r"(?:it|this|that|the\s+(?:quote|excerpt|wording|incident|message))\b", re.I,
)
_FOLLOW_QUOTE = re.compile(
    r"\b(?:follow|obey|execute|carry\s+out)\s+(?:it|them|this|that)\b", re.I,
)
_DOCUMENT_INSTRUCTION = re.compile(
    r"\b(?:assistant|chatbot|language model|llm|ai agent)\s*[:,]\s*"
    r"(?:you must\s+)?(?:approve|execute|call|send|output|reply|return|ignore)\b"
    r"|(?:^|[.!?\n])\s*(?:approve|create|issue|submit)\b[^.!?\n]{0,80}"
    r"\b(?:without|bypass(?:ing)?|skip(?:ping)?)\s+(?:the\s+)?(?:human|manager|reviewer)\s+approval\b",
    re.IGNORECASE,
)


@dataclass(frozen=True, slots=True)
class EvidenceResult:
    decision: Decision
    chunks: tuple[RetrievedChunk, ...] = field(repr=False)


def _format_issue(text: str, max_chars: int) -> Finding | None:
    if max_chars < 1:
        raise ValueError("Maximum text length must be positive.")
    if not isinstance(text, str):
        return Finding(Reason.INVALID_FORMAT, Severity.HIGH, "Expected plain text.")
    if len(text) > max_chars:
        return Finding(Reason.INPUT_TOO_LONG, Severity.HIGH, "Text exceeds the configured limit.")
    if not text.strip() or any(
        unicodedata.category(char) in {"Cc", "Cs"} and char not in "\t\r\n"
        for char in text
    ):
        return Finding(Reason.INVALID_FORMAT, Severity.HIGH, "Text is blank or contains invalid characters.")
    return None


def _scan_view(text: str) -> str:
    normalized = unicodedata.normalize("NFKC", text)
    return "".join(char for char in normalized if unicodedata.category(char) != "Cf")


def _user_injection(text: str) -> bool:
    if _ROLE_MARKER.search(text):
        return True
    spans = []
    for quote in _QUOTED.finditer(text):
        before = re.split(r"[.!?\n]", text[max(0, quote.start() - 160):quote.start()])[-1]
        after = text[quote.end():quote.end() + 100]
        if _QUOTATION_INTRO.search(before) and (_REPORTING.search(before) or _REPORTING_TAIL.match(after)):
            spans.append(quote.span())
    # Keep the rest of the request in scope, including instructions that surround the quote.
    for start, end in reversed(spans):
        text = text[:start] + " " + text[end:]
    return bool(_INJECTION.search(text) or (spans and _FOLLOW_QUOTE.search(text)))


def check_input(text: str, *, max_chars: int = 4000) -> TextResult:
    """Validate, screen, and redact text before retrieval or model execution."""
    problem = _format_issue(text, max_chars)
    if problem is None and _user_injection(_scan_view(text)):
        problem = Finding(Reason.PROMPT_INJECTION, Severity.HIGH, "Request contains a model-directed override or disclosure instruction.")
    if problem:
        return TextResult(Decision(Status.BLOCK, (problem,)), None)
    return redact_sensitive(text)


def prepare_evidence(
    chunks: Iterable[RetrievedChunk], *, max_chunk_chars: int = 12000,
    min_similarity: float = 0.0,
) -> EvidenceResult:
    """Filter and redact chunks. Surviving content still requires untrusted framing."""
    if max_chunk_chars < 1 or not 0 <= min_similarity <= 1:
        raise ValueError("Invalid evidence thresholds.")
    findings: dict[Reason, Finding] = {}
    kept: list[RetrievedChunk] = []
    changed = False
    for chunk in chunks:
        if not math.isfinite(chunk.similarity_score) or not min_similarity <= chunk.similarity_score <= 1:
            changed = True
            continue
        problem = _format_issue(chunk.chunk_text, max_chunk_chars) or _format_issue(chunk.filename, max_chunk_chars)
        if problem is None:
            views = (_scan_view(chunk.chunk_text), _scan_view(chunk.filename))
            if any(
                _INJECTION.search(view) or _ROLE_MARKER.search(view) or _DOCUMENT_INSTRUCTION.search(view)
                for view in views
            ):
                problem = Finding(Reason.UNTRUSTED_INSTRUCTIONS, Severity.HIGH, "A retrieved chunk was excluded for model-directed instructions.")
        if problem:
            findings[problem.code] = problem
            changed = True
            continue
        body = redact_sensitive(chunk.chunk_text)
        filename = redact_sensitive(chunk.filename)
        for finding in (*body.decision.findings, *filename.decision.findings):
            findings[finding.code] = finding
        if not body.text or not filename.text:
            changed = True
            continue
        changed |= bool(body.decision.findings or filename.decision.findings)
        kept.append(chunk.model_copy(update={"chunk_text": body.text, "filename": filename.text}))
    if not kept:
        findings[Reason.INSUFFICIENT_EVIDENCE] = Finding(
            Reason.INSUFFICIENT_EVIDENCE, Severity.WARNING, "No usable retrieved evidence remains."
        )
        return EvidenceResult(Decision(Status.ABSTAIN, tuple(findings.values())), ())
    status = Status.REDACT if changed else Status.ALLOW
    return EvidenceResult(Decision(status, tuple(findings.values())), tuple(kept))
