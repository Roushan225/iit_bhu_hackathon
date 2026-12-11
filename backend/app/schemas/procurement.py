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
from app.schemas.finance import BudgetSnapshot, FinanceEvaluationResponse, Money
from app.schemas.sourcing import Candidate
from app.schemas.vendor_research import ResearchQuote, VendorResearchResponse

# Line intentionally keeps existing imports clean


class PurchaseRequestDetails(BaseModel):
    item_description: str | None = Field(default=None, max_length=500)
    quantity: int | None = Field(default=None, ge=1, le=100000)
    budget_amount: Money | None = None
    currency: str | None = Field(default=None, pattern=r"^[A-Z]{3}$")
    specifications: list[str] = Field(default_factory=list, max_length=30)
    deadline: date | None = None

    @field_validator("item_description")
    @classmethod
    def clean_item_description(cls, value: str | None) -> str | None:
        return value.strip() if value and value.strip() else None

    @field_validator("specifications")
    @classmethod
    def clean_specifications(cls, values: list[str]) -> list[str]:
        return [value.strip() for value in values if value.strip()]


class InventorySnapshot(BaseModel):
    item_description: str = Field(min_length=1, max_length=500)
    on_hand_quantity: int = Field(ge=0)
    reserved_quantity: int = Field(ge=0)
    evidence_reference: str | None = Field(default=None, max_length=500)

    @field_validator("item_description")
    @classmethod
    def clean_item(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Inventory item description cannot be blank")
        return value

    @model_validator(mode="after")
    def reserved_cannot_exceed_on_hand(self) -> "InventorySnapshot":
        if self.reserved_quantity > self.on_hand_quantity:
            raise ValueError("reserved_quantity cannot exceed on_hand_quantity")
        return self

    @field_validator("evidence_reference")
    @classmethod
    def clean_reference(cls, value: str | None) -> str | None:
        return value.strip() if value and value.strip() else None


class InventoryAssessment(BaseModel):
    status: Literal["sufficient", "partial", "unavailable", "item_mismatch"]
    item_description: str | None
    requested_quantity: int | None
    available_quantity: int | None
    external_quantity_needed: int | None
    evidence_reference: str | None
    message: str


class PreviousOrderRecord(BaseModel):
    item_description: str = Field(min_length=1, max_length=500)
    vendor_name: str = Field(min_length=1, max_length=200)
    quantity: int = Field(gt=0)
    unit_price: Money
    currency: str = Field(default="USD", pattern=r"^[A-Z]{3}$")
    ordered_on: date | None = None
    evidence_reference: str | None = Field(default=None, max_length=500)


class PreviousOrderMatch(BaseModel):
    item_description: str
    vendor_name: str
    quantity: int
    unit_price: Money
    currency: str
    ordered_on: date | None
    evidence_reference: str | None


class HumanApprovalGate(BaseModel):
    status: Literal["not_requested", "pending", "approved", "rejected"]
    message: str


class SplitAllocation(BaseModel):
    vendor_name: str
    allocated_quantity: int = Field(gt=0)
    available_stock: int | None = None
    unit_price: Money
    tax_amount: Money
    shipping_amount: Money
    subtotal: Money
    total_cost: Money
    currency: str
    delivery_days: int | None = None
    reliability_percent: Decimal | None = None
    share_percent: Decimal
    rationale: str


class SplitPlan(BaseModel):
    is_split: bool
    total_requested_quantity: int = Field(gt=0)
    total_allocated_quantity: int = Field(ge=0)
    unallocated_quantity: int = Field(default=0, ge=0)
    total_cost: Money
    currency: str
    algorithm: str = "branch_and_bound_min_cost"
    allocations: list[SplitAllocation] = Field(default_factory=list)
    summary: str


class VendorExclusionReason(BaseModel):
    vendor_name: str
    stage: Literal["compliance", "finance", "research", "capacity"]
    reason: str
    evidence_references: list[str] = Field(default_factory=list)


class MockPurchaseOrder(BaseModel):
    order_id: str
    purchase_request_id: str
    vendor_name: str
    amount: Money
    currency: str
    status: Literal["mock_created"]
    is_split: bool = False
    allocations: list[SplitAllocation] = Field(default_factory=list)


class ProcurementEvaluationRequest(BaseModel):
    purchase_request_id: str | None = Field(default=None, max_length=100)
    request_text: str | None = Field(default=None, max_length=4000)
    request_details: PurchaseRequestDetails | None = None
    assessment_date: date = Field(default_factory=date.today)
    purchase_amount: Decimal | None = Field(default=None, ge=0, max_digits=14, decimal_places=2)
    currency: str | None = Field(default=None, pattern=r"^[A-Z]{3}$")
    budget: BudgetSnapshot | None = None
    inventory_snapshot: InventorySnapshot | None = None
    previous_orders: list[PreviousOrderRecord] = Field(default_factory=list, max_length=100)
    quotes: list[ResearchQuote] = Field(default_factory=list, max_length=20)
    vendor_records: list[ComplianceVendor] = Field(default_factory=list, max_length=20)
    compliance_requirements: ComplianceRequirements | None = None
    approvals: list[ApprovalRecord] = Field(default_factory=list, max_length=30)
    maximum_delivery_days: int | None = Field(default=None, ge=0, le=3650)
    minimum_orders_for_reliability: int = Field(default=5, ge=1, le=10000)
    price_outlier_threshold_percent: Decimal = Field(default=Decimal("20"), gt=0, le=100)
    policy_question: str | None = Field(default=None, max_length=1000)
    contract_question: str | None = Field(default=None, max_length=1000)
    human_approval: Literal["approved", "rejected"] | None = None

    @field_validator("purchase_request_id", "request_text")
    @classmethod
    def clean_optional_text_fields(cls, value: str | None) -> str | None:
        return value.strip() if value and value.strip() else None

    @field_validator("policy_question", "contract_question")
    @classmethod
    def clean_optional_text(cls, value: str | None) -> str | None:
        return value.strip() if value and value.strip() else None

    @model_validator(mode="after")
    def require_request_input(self) -> "ProcurementEvaluationRequest":
        if not self.request_text and not self.request_details:
            raise ValueError("Provide request_text or structured request_details")
        if self.vendor_records and not self.quotes:
            raise ValueError("Vendor records require quote data")
        return self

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
    workflow_run_id: str | None = None
    purchase_request_id: str
    request_details: PurchaseRequestDetails | None
    intake_status: Literal["ready", "clarification_required"]
    inventory: InventoryAssessment
    previous_order_matches: list[PreviousOrderMatch]
    finance: FinanceEvaluationResponse | None
    compliance: ComplianceEvaluationResponse | None
    vendor_research: VendorResearchResponse | None
    recommended_vendor: str | None
    split_plan: SplitPlan | None = None
    excluded_vendors: list[VendorExclusionReason] = Field(default_factory=list)
    recommendation_status: Literal["provisional_for_human_review", "no_clear_candidate"]
    workflow_status: Literal[
        "clarification_required",
        "internal_inventory_available",
        "awaiting_supplier_quotes",
        "specialists_complete",
        "awaiting_human_approval",
        "approval_rejected",
        "mock_purchase_order_created",
        "specialist_failure",
    ]
    approval: HumanApprovalGate
    mock_purchase_order: MockPurchaseOrder | None
    agent_errors: list[str] = Field(default_factory=list)
    warnings: list[str] = Field(default_factory=list)
    pending_candidates: list[Candidate] = Field(default_factory=list)
    missing_requirements: list[str] = Field(default_factory=list)
    requires_human_approval: bool = True
    rationale: str
