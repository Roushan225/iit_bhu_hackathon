from __future__ import annotations

from datetime import date
from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, Field, field_validator, model_validator

from app.schemas.compliance import (
    ApprovalRecord,
    ComplianceEvaluationResponse,
    ComplianceRequirements,
    ComplianceVendor,
)
from app.schemas.finance import BudgetSnapshot, FinanceEvaluationResponse
from app.schemas.vendor_research import ResearchQuote, VendorResearchResponse


class ProcurementEvaluationRequest(BaseModel):
    purchase_request_id: str = Field(min_length=1, max_length=100)
    assessment_date: date = Field(default_factory=date.today)
    purchase_amount: Decimal | None = Field(default=None, ge=0, max_digits=14, decimal_places=2)
    currency: str = Field(default="USD", pattern=r"^[A-Z]{3}$")
    budget: BudgetSnapshot | None = None
    quotes: list[ResearchQuote] = Field(min_length=1, max_length=20)
    vendor_records: list[ComplianceVendor] = Field(default_factory=list, max_length=20)
    compliance_requirements: ComplianceRequirements | None = None
    approvals: list[ApprovalRecord] = Field(default_factory=list, max_length=30)
    maximum_delivery_days: int | None = Field(default=None, ge=0, le=3650)
    minimum_orders_for_reliability: int = Field(default=5, ge=1, le=10000)
    price_outlier_threshold_percent: Decimal = Field(default=Decimal("20"), gt=0, le=100)
    policy_question: str | None = Field(default=None, max_length=1000)
    contract_question: str | None = Field(default=None, max_length=1000)

    @field_validator("purchase_request_id")
    @classmethod
    def clean_request_id(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("purchase_request_id cannot be blank")
        return value

    @field_validator("policy_question", "contract_question")
    @classmethod
    def clean_optional_text(cls, value: str | None) -> str | None:
        return value.strip() if value and value.strip() else None

    @model_validator(mode="after")
    def vendor_records_match_quote_list(self) -> "ProcurementEvaluationRequest":
        quote_names = {quote.vendor_name.casefold() for quote in self.quotes}
        record_names = [vendor.vendor_name.casefold() for vendor in self.vendor_records]
        if len(record_names) != len(set(record_names)):
            raise ValueError("Provide at most one vendor record per supplier")
        if not set(record_names).issubset(quote_names):
            raise ValueError("Vendor records must match suppliers in the quote list")
        return self


class ProcurementEvaluationResponse(BaseModel):
    purchase_request_id: str
    finance: FinanceEvaluationResponse
    compliance: ComplianceEvaluationResponse
    vendor_research: VendorResearchResponse
    recommended_vendor: str | None
    recommendation_status: Literal["provisional_for_human_review", "no_clear_candidate"]
    requires_human_approval: bool = True
    rationale: str
