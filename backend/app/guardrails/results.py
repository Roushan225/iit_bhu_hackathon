"""Safe, immutable decisions shared by the guardrail entry points."""

from dataclasses import dataclass, field
from enum import StrEnum


class Status(StrEnum):
    ALLOW = "allow"
    REDACT = "redact"
    BLOCK = "block"
    ABSTAIN = "abstain"


class Severity(StrEnum):
    WARNING = "warning"
    HIGH = "high"


class Reason(StrEnum):
    INVALID_FORMAT = "invalid_format"
    INPUT_TOO_LONG = "input_too_long"
    PROMPT_INJECTION = "prompt_injection"
    UNTRUSTED_INSTRUCTIONS = "untrusted_instructions"
    SECRET_REDACTED = "secret_redacted"
    PII_REDACTED = "pii_redacted"
    INVALID_CITATION = "invalid_citation"
    MISSING_CITATION = "missing_citation"
    INSUFFICIENT_EVIDENCE = "insufficient_evidence"
    UNSUPPORTED_ACTION = "unsupported_action"
    DETERMINISTIC_MISMATCH = "deterministic_mismatch"
    CURRENCY_MISMATCH = "currency_mismatch"
    BUDGET_UNVERIFIED = "budget_unverified"
    OVER_BUDGET = "over_budget"
    VENDOR_INELIGIBLE = "vendor_ineligible"
    QUOTE_EXPIRED = "quote_expired"
    COMPLIANCE_FAILED = "compliance_failed"
    APPROVAL_REQUIRED = "approval_required"
    APPROVAL_MISMATCH = "approval_mismatch"
    RATE_LIMITED = "rate_limited"
    RATE_LIMIT_CAPACITY = "rate_limit_capacity"


@dataclass(frozen=True, slots=True)
class Finding:
    code: Reason
    severity: Severity
    message: str


@dataclass(frozen=True, slots=True)
class Decision:
    status: Status
    findings: tuple[Finding, ...] = ()


@dataclass(frozen=True, slots=True)
class TextResult:
    decision: Decision
    text: str | None = field(repr=False)
