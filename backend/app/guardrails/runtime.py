"""Application helpers for enforcing safety decisions at model boundaries."""

import re
from typing import Any, Literal

from .input import check_input
from .privacy import redact_sensitive
from .rag import asserts_live_state

_DOCUMENT_TERMS = re.compile(
    r"\b(?:policy|policies|contracts?|guidelines?|procedures?|rules?|requirements?|handbook|manual|documents?|resumes?|cvs?|files?|reports?|uploaded)\b"
    r"|\b(?:approval threshold|minimum bid count|how many (?:bids|quotes|quotations) (?:are required|do (?:i|we) need))\b",
    re.I,
)
_LIVE = re.compile(
    r"\b(?:PR|PO|SKU)[-\s]+\d\w*\b"
    r"|\b(?:my|our|this|the)\s+(?:purchase\s+)?(?:request|order)\b"
    r"|\b(?:current|live|available|remaining)\s+(?:(?:purchase|department|vendor)\s+)?"
    r"(?:budget|stock|inventory|commitments?|permissions?|status|balance)\b"
    r"|\b(?:has|have|was|were|is|are)\b[^?.!]{0,75}\b"
    r"(?:already\s+|been\s+)?(?:approved|rejected|submitted|paid|placed|issued|in stock)\b"
    r"|\b(?:status|balance)\s+of\b|\b(?:can|may)\s+i\s+(?:approve|authorize|issue)\b"
    r"|\b(?:did|has)\b[^?.!]{0,60}\b(?:win|won|receive|received|secure|secured)\b"
    r"[^?.!]{0,30}\b(?:bid|order|approval|award)\b",
    re.I,
)


class GuardrailInputError(ValueError):
    """Safe to expose as a validation error without the original input."""


def screen_model_text(text: str, *, max_chars: int = 4000) -> str:
    result = check_input(text, max_chars=max_chars)
    if result.text is None:
        raise GuardrailInputError(result.decision.findings[0].message)
    return result.text


def question_scope(question: str) -> Literal["document", "live_state", "unknown"]:
    """Conservatively accept explicit document/policy questions for the shared RAG endpoint."""
    if _LIVE.search(question):
        return "live_state"
    return "document" if _DOCUMENT_TERMS.search(question) else "unknown"


def safe_explanation(text: str) -> str | None:
    """Do not publish a model-drafted claim of live state or an executed action."""
    if asserts_live_state(text):
        return None
    return redact_sensitive(text).text


def safe_payload(value: Any) -> Any:
    """Redact values before serializing model-bound structured data."""
    if isinstance(value, str):
        return redact_sensitive(value).text
    if isinstance(value, list):
        return [safe_payload(item) for item in value]
    if isinstance(value, dict):
        return {key: safe_payload(item) for key, item in value.items()}
    return value
