from __future__ import annotations

from datetime import date
from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, Field


class VendorInput(BaseModel):
    companyName: str = Field(min_length=2, max_length=200)
    contactPerson: str = Field(min_length=2, max_length=200)
    email: str = Field(min_length=3, max_length=320)
    phone: str = Field(min_length=7, max_length=40)
    address: str = Field(min_length=5, max_length=1000)
    category: str = Field(min_length=2, max_length=100)
    website: str = Field(default="", max_length=500)
    gstNumber: str = Field(default="", max_length=40)
    paymentTerms: str = Field(min_length=1, max_length=200)
    deliveryTime: str = Field(min_length=1, max_length=120)
    status: str = Field(default="Active", max_length=40)
    notes: str = Field(default="", max_length=2000)
    reliabilityScore: Decimal | None = Field(default=None, ge=0, le=100)
    totalOrders: int = Field(default=0, ge=0)


class PurchaseRequestInput(BaseModel):
    title: str = Field(min_length=3, max_length=240)
    itemName: str = Field(min_length=2, max_length=500)
    category: str = Field(min_length=2, max_length=100)
    description: str = Field(min_length=5, max_length=3000)
    quantity: int = Field(gt=0, le=100000)
    estimatedUnitPrice: Decimal = Field(gt=0, max_digits=14, decimal_places=2)
    department: str = Field(default="General", min_length=2, max_length=160)
    requestedBy: str = Field(min_length=2, max_length=200)
    justification: str = Field(min_length=5, max_length=3000)
    requiredDeliveryDate: date
    currency: str = Field(default="INR", pattern=r"^[A-Z]{3}$")
    deliveryLocation: str = Field(default="", max_length=240)
    specifications: list[str] = Field(default_factory=list, max_length=30)


class PurchaseRequestStatusUpdate(BaseModel):
    status: str = Field(min_length=2, max_length=40)
    statusNotes: str = Field(default="", max_length=2000)


class InventoryItemInput(BaseModel):
    productName: str = Field(min_length=2, max_length=500)
    sku: str = Field(min_length=3, max_length=80)
    category: str = Field(min_length=2, max_length=100)
    description: str = Field(min_length=5, max_length=3000)
    unitOfMeasurement: str = Field(default="Units", max_length=40)
    availableQuantity: int = Field(ge=0, le=10000000)
    reservedQuantity: int = Field(default=0, ge=0, le=10000000)
    minimumStockLevel: int = Field(default=0, ge=0, le=10000000)
    unitPrice: Decimal = Field(ge=0, max_digits=14, decimal_places=2)
    storageLocation: str = Field(min_length=2, max_length=240)
    supplierName: str = Field(default="", max_length=200)


class QuoteInput(BaseModel):
    referenceNumber: str = Field(min_length=2, max_length=100)
    vendorId: str = Field(min_length=2, max_length=60)
    vendorName: str = Field(min_length=2, max_length=200)
    requestId: str = Field(min_length=2, max_length=50)
    requestTitle: str = Field(default="", max_length=240)
    productDetails: str = Field(min_length=2, max_length=500)
    quantity: Decimal = Field(gt=0, max_digits=12, decimal_places=3)
    unitPrice: Decimal = Field(ge=0, max_digits=14, decimal_places=2)
    tax: Decimal | None = Field(default=None, ge=0, max_digits=14, decimal_places=2)
    deliveryCharges: Decimal | None = Field(default=None, ge=0, max_digits=14, decimal_places=2)
    totalAmount: Decimal = Field(ge=0, max_digits=14, decimal_places=2)
    deliveryDays: int = Field(ge=0, le=3650)
    paymentTerms: str = Field(min_length=1, max_length=500)
    submissionDate: date
    validityDate: date
    fileName: str = Field(min_length=1, max_length=255)
    fileSizeKb: int = Field(default=0, ge=0)
    warrantyMonths: int | None = Field(default=None, ge=0, le=600)
    currency: str = Field(default="INR", pattern=r"^[A-Z]{3}$")
    status: str = Field(default="Pending", max_length=40)


class QuoteStatusUpdate(BaseModel):
    status: str = Field(min_length=2, max_length=40)


class InventoryDeleteResponse(BaseModel):
    message: str


class WorkflowApprovalInput(BaseModel):
    human_approval: str | None = Field(default=None, pattern=r"^(approved|rejected)$")
    workflow_id: str | None = Field(default=None, max_length=60)
    force: bool = False


class ReviewerDecisionInput(BaseModel):
    decision: Literal["approved", "rejected"]
    workflow_id: str = Field(min_length=1, max_length=60)
    notes: str = Field(default="", max_length=1000)


class IntakeChatMessage(BaseModel):
    role: Literal["user", "assistant"]
    content: str = Field(min_length=1, max_length=4000)


class IntakeDraft(BaseModel):
    title: str = Field(default="", max_length=240)
    itemName: str = Field(default="", max_length=500)
    category: str = Field(default="IT Infrastructure", max_length=100)
    description: str = Field(default="", max_length=3000)
    justification: str = Field(default="", max_length=3000)
    quantity: int | None = Field(default=None, ge=1, le=100000)
    estimatedUnitPrice: Decimal | None = Field(default=None, gt=0, max_digits=14, decimal_places=2)
    currency: str = Field(default="INR", pattern=r"^[A-Z]{3}$")
    department: str = Field(default="", max_length=160)
    requestedBy: str = Field(default="", max_length=200)
    requiredDeliveryDate: date | None = None
    deliveryLocation: str = Field(default="", max_length=240)
    specifications: list[str] = Field(default_factory=list, max_length=30)


class IntakeDbContext(BaseModel):
    inventory_match: dict | None = None
    inventory_checked_location: str | None = None
    matching_offers_count: int = 0
    active_vendors_count: int = 0
    min_unit_price: float | None = None
    max_unit_price: float | None = None
    available_specs: list[str] = Field(default_factory=list)
    suggested_items: list[str] = Field(default_factory=list)
    ambiguous_items: list[str] = Field(default_factory=list)


class IntakeChatRequest(BaseModel):
    messages: list[IntakeChatMessage] = Field(min_length=1, max_length=40)
    draft: IntakeDraft = Field(default_factory=IntakeDraft)


class IntakeChatResponse(BaseModel):
    reply: str
    stage: Literal["gathering", "confirming", "confirmed"]
    draft: IntakeDraft
    missing_fields: list[str]
    db_context: IntakeDbContext
    final_prompt: str | None = None
    ready_to_submit: bool = False
    quick_replies: list[str] = Field(default_factory=list)
    clarification_needed: bool = False
    ambiguous_items: list[str] = Field(default_factory=list)
    validation_issues: list[str] = Field(default_factory=list)
    estimated_total: Decimal | None = None
    currency: str = "INR"
