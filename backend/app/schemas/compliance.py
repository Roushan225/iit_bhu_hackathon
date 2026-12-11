from __future__ import annotations

from datetime import date
from decimal import Decimal
from typing import Annotated, Literal
from uuid import UUID

from pydantic import BaseModel, Field, field_validator, model_validator

Money = Annotated[Decimal, Field(ge=0, max_digits=14, decimal_places=2)]


class CertificationEvidence(BaseModel):
    name: str = Field(min_length=1, max_length=150)
    verification_status: Literal["verified", "unverified", "missing"] = "unverified"
    valid_until: date | None = None
    evidence_reference: str | None = Field(default=None, max_length=500)

    @field_validator("name")
    @classmethod
    def clean_name(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Certification name cannot be blank")
        return value

    @field_validator("evidence_reference")
    @classmethod
    def clean_evidence_reference(cls, value: str | None) -> str | None:
        return value.strip() if value and value.strip() else None


class ComplianceVendor(BaseModel):
    vendor_name: str = Field(min_length=1, max_length=200)
    status: Literal["active", "inactive", "suspended", "restricted", "unknown"] = "unknown"
    status_evidence_reference: str | None = Field(default=None, max_length=500)
    certifications: list[CertificationEvidence] = Field(default_factory=list, max_length=50)
    quote_valid_until: date | None = None
    quote_evidence_reference: str | None = Field(default=None, max_length=500)
    warranty_months: int | None = Field(default=None, ge=0, le=600)
    warranty_evidence_reference: str | None = Field(default=None, max_length=500)

    @field_validator("vendor_name")
    @classmethod
    def clean_vendor_name(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Vendor name cannot be blank")
        return value

    @field_validator(
        "status_evidence_reference", "quote_evidence_reference", "warranty_evidence_reference"
    )
    @classmethod
    def clean_evidence_references(cls, value: str | None) -> str | None:
        return value.strip() if value and value.strip() else None


class ApprovalRequirement(BaseModel):
    amount_threshold: Money
    required_role: str = Field(min_length=1, max_length=100)

    @field_validator("required_role")
    @classmethod
    def clean_role(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Approval role cannot be blank")
        return value


class ComplianceRequirements(BaseModel):
    policy_reference: str | None = Field(default=None, max_length=500)
    required_certifications: list[str] = Field(default_factory=list, max_length=30)
    certification_expiry_required: bool = True
    minimum_bid_count: int | None = Field(default=None, ge=1, le=20)
    minimum_warranty_months: int | None = Field(default=None, ge=0, le=600)
    approval_requirement: ApprovalRequirement | None = None

    @field_validator("policy_reference")
    @classmethod
    def clean_policy_reference(cls, value: str | None) -> str | None:
        return value.strip() if value and value.strip() else None

    @field_validator("required_certifications")
    @classmethod
    def clean_certifications(cls, values: list[str]) -> list[str]:
        cleaned = [value.strip() for value in values if value.strip()]
        if len({value.casefold() for value in cleaned}) != len(cleaned):
            raise ValueError("Required certification names must be unique")
        return cleaned


class ApprovalRecord(BaseModel):
    role: str = Field(min_length=1, max_length=100)
    status: Literal["approved", "pending", "rejected"]
    approver_name: str | None = Field(default=None, max_length=200)
    evidence_reference: str | None = Field(default=None, max_length=500)

    @field_validator("role")
    @classmethod
    def clean_role(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Approval role cannot be blank")
        return value

    @field_validator("evidence_reference")
    @classmethod
    def clean_evidence_reference(cls, value: str | None) -> str | None:
        return value.strip() if value and value.strip() else None


class ComplianceEvaluationRequest(BaseModel):
    purchase_request_id: str | None = Field(default=None, max_length=100)
    assessment_date: date = Field(default_factory=date.today)
    purchase_amount: Money | None = None
    currency: str = Field(default="USD", pattern=r"^[A-Z]{3}$")
    vendors: list[ComplianceVendor] = Field(default_factory=list, max_length=20)
    requirements: ComplianceRequirements | None = None
    approvals: list[ApprovalRecord] = Field(default_factory=list, max_length=30)
    policy_question: str | None = Field(default=None, max_length=1000)
    contract_question: str | None = Field(default=None, max_length=1000)

    @field_validator("purchase_request_id", "policy_question", "contract_question")
    @classmethod
    def strip_optional_text(cls, value: str | None) -> str | None:
        return value.strip() if value and value.strip() else None


class ComplianceEvidence(BaseModel):
    source_type: Literal["policy", "contract"]
    document_id: UUID
    filename: str
    page_number: int | None
    excerpt: str
    similarity_score: float = Field(ge=0, le=1)


class ComplianceFinding(BaseModel):
    code: str
    status: Literal["pass", "fail", "needs_review"]
    message: str
    vendor_name: str | None = None
    evidence_reference: str | None = None
    evidence: list[ComplianceEvidence] = Field(default_factory=list)


class VendorComplianceDecision(BaseModel):
    vendor_name: str
    decision: Literal["approved", "rejected", "review_required"]
    summary_reason: str
    passed_checks: list[ComplianceFinding] = Field(default_factory=list)
    failed_checks: list[ComplianceFinding] = Field(default_factory=list)
    review_checks: list[ComplianceFinding] = Field(default_factory=list)
    evidence_references: list[str] = Field(default_factory=list)


class ComplianceEvaluationResponse(BaseModel):
    purchase_request_id: str | None
    assessment_date: date
    policy_reference: str | None
    overall_status: Literal["compliant", "non_compliant", "review_required"]
    findings: list[ComplianceFinding]
    vendor_decisions: list[VendorComplianceDecision] = Field(default_factory=list)
    policy_sources: list[ComplianceEvidence]
    contract_sources: list[ComplianceEvidence]
    warnings: list[str]
    explanation: str | None = Field(default=None, max_length=2000)
