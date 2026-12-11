"""Pattern-based redaction of common credentials and personal identifiers."""

import re

from .results import Decision, Finding, Reason, Severity, Status, TextResult

_SECRET = re.compile(
    r"-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----[\s\S]*?"
    r"(?:-----END [A-Z0-9 ]*PRIVATE KEY-----|\Z)"
    r"|\b(?:AKIA|ASIA)[A-Z0-9]{16}\b"
    r"|\b(?:AIza[\w-]{35}|gh[pousr]_[\w]{20,}|github_pat_[\w]{20,}"
    r"|sk_(?:live|test)_[\w-]{12,}|sk-(?:proj-)?[\w-]{16,})\b"
    r"|\beyJ[\w-]+\.eyJ[\w-]+\.[\w-]+"
    r"|\bauthorization[\"']?\s*[:=]\s*[\"']?\s*"
    r"(?:basic|bearer)[ \t]+[A-Za-z0-9._~+/=-]+[\"']?"
    r"|\bbearer[ \t]+[A-Za-z0-9._~+/=-]{8,}"
    r"|\b(?:postgres(?:ql)?|mysql|mongodb(?:\+srv)?|redis)(?:\+[a-z0-9]+)?://[^\s/@:]+:[^\s/@]+@"
    r"|\b(?:[\w-]*[_-])?(?:password|passwd|pwd|secret|"
    r"api[ _-]?key|client[ _-]?secret|(?:access|refresh|auth)[ _-]?token|secret[ _-]?access[ _-]?key)"
    r"""["']?\s*[:=]\s*(?:"(?:\\.|[^"\\\r\n])*"|'(?:\\.|[^'\\\r\n])*'|[^\s,;{}"'\[\]]+)"""
    r"|\b(?:credential|authentication|login)\s+(?:hint|value)(?:\s*[:=]\s*|\s+(?:is\s+)?)"
    r"(?=[A-Za-z0-9_./+~=-]{12,}(?![\w/+~=-]|\.[\w.]))"
    r"[A-Za-z0-9]+(?:[._/+~-][A-Za-z0-9]+)+={0,2}(?![\w/+~=-]|\.[\w.])",
    re.IGNORECASE,
)
_BANK_ACCOUNT = re.compile(
    r"(?P<label>\bbank[ _-]*account(?:[ _-]*(?:number|no\.?))?[\"']?\s*[:=]\s*)"
    r"""(?P<value>"(?:\\.|[^"\\\r\n])*"|'(?:\\.|[^'\\\r\n])*'|[A-Za-z0-9-]*\d[A-Za-z0-9-]*(?: +\d+)*)""",
    re.IGNORECASE,
)
_PII = re.compile(
    r"(?<![\w.+-])[\w.+-]+@[\w-]+(?:\.[\w-]+)*\.[A-Za-z]{2,63}\b"
    r"|(?<![\w-])\d{3}-\d{2}-\d{4}(?![\w-])"
    r"|\b(?:phone|mobile|tel(?:ephone)?)\s*[:=]\s*\+?\d(?:[\d ().-]{5,}\d)"
    r"|\b(?:aadhaar|ssn|passport(?: number)?)\s*[:=]\s*"
    r"[A-Za-z0-9-]*\d[A-Za-z0-9-]*(?:[ ]\d{4}){0,2}",
    re.IGNORECASE,
)
_CARD = re.compile(r"(?<![\w-])(?<!\d )(?<!\d-)(?:\d[ -]?){12,18}\d(?![\w-]|[ -]?\d)")


def _redact_card(match: re.Match[str]) -> str:
    digits = [int(char) for char in match[0] if char.isdecimal()]
    total = 0
    for index, digit in enumerate(reversed(digits)):
        value = 2 * digit if index % 2 else digit
        total += value - 9 if value > 9 else value
    return "[REDACTED_PII]" if total % 10 == 0 and len(set(digits)) > 1 else match[0]


def _redact_bank_account(match: re.Match[str]) -> str:
    first = match["value"][0]
    quote = first if first in {"'", '"'} else '"'
    return f"{match['label']}{quote}[REDACTED_PII]{quote}"


def redact_sensitive(text: str) -> TextResult:
    """Return sanitized text with category-only findings."""
    bank_sanitized = _BANK_ACCOUNT.sub(_redact_bank_account, text)
    sanitized, secrets = _SECRET.subn("[REDACTED_SECRET]", bank_sanitized)
    sanitized, pii = _PII.subn("[REDACTED_PII]", sanitized)
    cards_redacted = _CARD.sub(_redact_card, sanitized)
    findings = []
    if secrets:
        findings.append(Finding(Reason.SECRET_REDACTED, Severity.HIGH, "Credential-like content was redacted."))
    if bank_sanitized != text or pii or cards_redacted != sanitized:
        findings.append(Finding(Reason.PII_REDACTED, Severity.WARNING, "Personal or financial identifiers were redacted."))
    return TextResult(Decision(Status.REDACT if findings else Status.ALLOW, tuple(findings)), cards_redacted)
