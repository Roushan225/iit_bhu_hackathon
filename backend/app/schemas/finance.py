from __future__ import annotations

from decimal import Decimal
from typing import Annotated, Literal
from uuid import UUID

from pydantic import BaseModel, Field, field_validator, model_validator

Money = Annotated[Decimal, Field(ge=0, max_digits=14, decimal_places=2)]


class QuoteLineItem(BaseModel):
    description: str = Field(min_length=1, max_length=250)
    quantity: Decimal = Field(gt=0, max_digits=12, decimal_places=3)
    unit_price: Money
    stated_line_total: Money | None = None

    @field_validator("description")
    @classmethod
    def clean_description(cls, value: str) -> str:
        return value.strip()


class VendorQuote(BaseModel):
    vendor_name: str = Field(min_length=1, max_length=200)
    currency: str = Field(default="USD", pattern=r"^[A-Z]{3}$")
    line_items: list[QuoteLineItem] = Field(min_length=1, max_length=100)
    tax_amount: Money = Field(default=Decimal("0.00"), ge=0, max_digits=14, decimal_places=2)
    shipping_amount: Money = Field(default=Decimal("0.00"), ge=0, max_digits=14, decimal_places=2)
    discount_amount: Money = Field(default=Decimal("0.00"), ge=0, max_digits=14, decimal_places=2)
    stated_total: Money | None = None
    payment_terms: str | None = Field(default=None, max_length=500)

    @field_validator("vendor_name")
    @classmethod
    def clean_vendor_name(cls, value: str) -> str:
        return value.strip()

    @field_validator("payment_terms")
    @classmethod
    def clean_payment_terms(cls, value: str | None) -> str | None:
        return value.strip() if value and value.strip() else None

    @model_validator(mode="after")
    def discount_must_not_exceed_total(self) -> "VendorQuote":
        subtotal = sum(
            (line.quantity * line.unit_price for line in self.line_items), Decimal("0.00")
        )
        if self.discount_amount > subtotal + self.tax_amount + self.shipping_amount:
            raise ValueError("discount_amount cannot exceed subtotal, tax, and shipping combined")
        return self


class BudgetSnapshot(BaseModel):
    currency: str = Field(default="USD", pattern=r"^[A-Z]{3}$")
    allocated_amount: Money
    committed_amount: Money


class FinanceEvaluationRequest(BaseModel):
    purchase_request_id: str | None = Field(default=None, max_length=100)
    budget: BudgetSnapshot | None = None
    quotes: list[VendorQuote] = Field(min_length=1, max_length=20)
    policy_question: str | None = Field(default=None, max_length=1000)

    @field_validator("purchase_request_id", "policy_question")
    @classmethod
    def strip_optional_text(cls, value: str | None) -> str | None:
        return value.strip() if value and value.strip() else None


class QuoteFinanceCheck(BaseModel):
    vendor_name: str
    currency: str
    subtotal: Money
    tax_amount: Money
    shipping_amount: Money
    discount_amount: Money
    calculated_total: Money
    stated_total: Money | None
    discrepancies: list[str]
    payment_terms: str | None


class BudgetAssessment(BaseModel):
    currency: str
    allocated_amount: Money
    committed_amount: Money
    remaining_amount: Decimal
    lowest_quote_total: Money | None
    status: Literal["within_budget", "over_budget", "unknown"]


class VendorPaymentTerms(BaseModel):
    vendor_name: str
    payment_terms: str | None


class PaymentTermsComparison(BaseModel):
    terms_by_vendor: list[VendorPaymentTerms]
    terms_differ: bool
    review_recommended: bool


class FinancePolicySource(BaseModel):
    document_id: UUID
    filename: str
    page_number: int | None
    content: str
    similarity_score: float = Field(ge=0, le=1)


class FinanceEvaluationResponse(BaseModel):
    purchase_request_id: str | None
    currency: str | None
    budget: BudgetAssessment | None
    quotes: list[QuoteFinanceCheck]
    lowest_cost_vendor: str | None
    potential_savings_vs_next_quote: Money | None
    payment_terms: PaymentTermsComparison
    policy_sources: list[FinancePolicySource]
    warnings: list[str]
    explanation: str | None = Field(default=None, max_length=2000)
