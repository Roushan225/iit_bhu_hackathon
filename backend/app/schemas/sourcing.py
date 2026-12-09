from datetime import date
from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class OfferTerms(BaseModel):
    """Optional during onboarding. Discovery checks the required fields before use."""
    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")
    unitPrice: Decimal | None = Field(None, gt=0, max_digits=14, decimal_places=2)
    quantity: int | None = Field(None, gt=0, le=100000)
    stock: int | None = Field(None, ge=0)
    tax: Decimal | None = Field(None, ge=0, max_digits=14, decimal_places=2)
    shipping: Decimal | None = Field(None, ge=0, max_digits=14, decimal_places=2)
    deliveryDays: int | None = Field(None, ge=0, le=3650)
    paymentTerms: str | None = Field(None, max_length=500)
    validUntil: date | None = None
    currency: str | None = Field(None, pattern=r"^[A-Z]{3}$")
    source: str | None = Field(None, max_length=300)
    location: str | None = Field(None, max_length=240)
    specifications: str | None = Field(None, max_length=1500)
    warrantyMonths: int | None = Field(None, ge=0, le=600)
    pricingMode: Literal["fixed", "per_unit"] = "fixed"
    taxRatePercent: Decimal | None = Field(None, ge=0, le=100, max_digits=5, decimal_places=2)
    minQuantity: int | None = Field(None, ge=1, le=100000)


class Candidate(BaseModel):
    key: str
    vendor_id: str
    vendor_name: str
    item: str
    terms: OfferTerms
    missing: list[str] = []
    reason: str = ""
    verified: bool = False


class ResumeInput(BaseModel):
    workflow_id: str | None = None
    candidate_key: str | None = None
    vendor_id: str | None = None
    terms: OfferTerms | None = None
    confirmed: bool = False
    reusable: bool = False
    available_stock: int | None = Field(None, ge=0, le=10000000)


class ImportInput(BaseModel):
    csv_text: str = Field(min_length=1, max_length=2_000_000)
    mapping: dict[str, str] = Field(default_factory=dict)
    mode: Literal["preview", "import"] = "preview"
