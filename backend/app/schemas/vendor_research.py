from __future__ import annotations

from datetime import date
from decimal import Decimal

from pydantic import BaseModel, Field, field_validator, model_validator

from app.schemas.finance import Money, VendorQuote


class VendorPerformance(BaseModel):
    completed_orders: int = Field(ge=0)
    on_time_deliveries: int = Field(ge=0)
    late_deliveries: int = Field(ge=0)
    evidence_reference: str | None = Field(default=None, max_length=500)

    @model_validator(mode="after")
    def delivery_counts_must_fit_history(self) -> "VendorPerformance":
        if self.on_time_deliveries + self.late_deliveries > self.completed_orders:
            raise ValueError("Delivery counts cannot exceed completed_orders")
        return self

    @field_validator("evidence_reference")
    @classmethod
    def clean_reference(cls, value: str | None) -> str | None:
        return value.strip() if value and value.strip() else None


class ResearchQuote(VendorQuote):
    quote_valid_until: date | None = None
    quote_evidence_reference: str | None = Field(default=None, max_length=500)
    delivery_days: int | None = Field(default=None, ge=0, le=3650)
    delivery_evidence_reference: str | None = Field(default=None, max_length=500)
    warranty_months: int | None = Field(default=None, ge=0, le=600)
    warranty_evidence_reference: str | None = Field(default=None, max_length=500)
    available_stock: int | None = Field(default=None, ge=0, le=1000000)
    min_order_qty: int = Field(default=1, ge=1, le=100000)
    performance: VendorPerformance | None = None

    @field_validator(
        "quote_evidence_reference", "delivery_evidence_reference", "warranty_evidence_reference"
    )
    @classmethod
    def clean_evidence_reference(cls, value: str | None) -> str | None:
        return value.strip() if value and value.strip() else None


class VendorResearchRequest(BaseModel):
    purchase_request_id: str | None = Field(default=None, max_length=100)
    requested_item_description: str | None = Field(default=None, max_length=500)
    requested_quantity: int | None = Field(default=None, ge=1, le=100000)
    required_specifications: list[str] = Field(default_factory=list, max_length=30)
    maximum_delivery_days: int | None = Field(default=None, ge=0, le=3650)
    minimum_orders_for_reliability: int = Field(default=5, ge=1, le=10000)
    price_outlier_threshold_percent: Decimal = Field(default=Decimal("20"), gt=0, le=100)
    quotes: list[ResearchQuote] = Field(min_length=1, max_length=20)

    @field_validator("purchase_request_id")
    @classmethod
    def clean_request_id(cls, value: str | None) -> str | None:
        return value.strip() if value and value.strip() else None

    @model_validator(mode="after")
    def vendor_names_must_be_unique(self) -> "VendorResearchRequest":
        names = [quote.vendor_name.casefold() for quote in self.quotes]
        if len(names) != len(set(names)):
            raise ValueError("Provide one current quote per vendor")
        return self


class VendorQuoteResearch(BaseModel):
    vendor_name: str
    currency: str
    calculated_total: Money
    stated_total: Money | None
    delivery_days: int | None
    reliability_percent: Decimal | None
    completed_orders: int | None
    rank: int | None
    price_variance_from_median_percent: Decimal | None
    quote_checks: list[str]
    findings: list[str]


class VendorResearchResponse(BaseModel):
    purchase_request_id: str | None
    quotes: list[VendorQuoteResearch]
    lowest_cost_vendor: str | None
    fastest_delivery_vendor: str | None
    most_reliable_vendor: str | None
    warnings: list[str]
    explanation: str | None = Field(default=None, max_length=2000)
