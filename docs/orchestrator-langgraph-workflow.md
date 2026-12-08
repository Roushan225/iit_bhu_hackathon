# ProcurePilot Orchestrator

> **Workflow guide · LangGraph-style design**  
> A visual map of how a purchase request moves from intake to a human-reviewed decision.

## At a glance

The **Orchestrator** coordinates the procurement workflow. It collects the request, checks stock and order history, asks specialist agents to evaluate supplier quotes, combines their findings, and pauses for human approval before preparing a mock purchase order.

```mermaid
flowchart LR
    A[Purchase request] --> B[Understand request]
    B --> C{Enough details?}
    C -- No --> D[Ask for clarification]
    C -- Yes --> E[Check inventory]
    E --> F{Stock covers request?}
    F -- Yes --> G[Use internal stock]
    F -- No --> H[Check order history]
    H --> I{Supplier quotes provided?}
    I -- No --> J[Wait for quotes]
    I -- Yes --> K[Evaluate quotes in parallel]
    K --> L[Combine findings and select eligible supplier]
    L --> M{Eligible supplier?}
    M -- No --> N[Return findings; no recommendation]
    M -- Yes --> O[Request human approval]
    O -- Pending --> P[Pause for reviewer]
    O -- Rejected --> Q[Stop; no order]
    O -- Approved --> R[Prepare mock purchase order]
```

## Workflow nodes

| Node | What it does | Main result |
|---|---|---|
| **1. Understand request** | Uses structured `request_details`, or extracts item, quantity, budget, specifications, currency, and deadline from `request_text`. | `request_details` |
| **2. Validate request** | Checks that an item and quantity are available to continue. If either is missing, returns a clarification response. | `ready` or `clarification_required` |
| **3. Check inventory** | Calculates available stock (`on hand − reserved`) and the external quantity needed. A matching source reference is required to rely on the snapshot. | Inventory status and shortfall |
| **4. Search previous orders** | Finds matching item names in the order history supplied with the request. | Previous order matches |
| **5. Check quote availability** | Stops sourcing when inventory fully covers the request. If external sourcing is needed but there are no quotes, asks for quotes. | Continue, finish, or wait |
| **6. Run Finance Agent** | Calculates landed quote totals, checks stated totals, compares payment terms, and checks the budget. | Finance report |
| **7. Run Compliance Agent** | Applies supplied procurement rules and vendor facts. Optional policy and contract questions can retrieve RAG evidence. | Compliance findings and evidence |
| **8. Run Vendor Research Agent** | Checks quote scope, quantity, specifications, delivery, price outliers, and supplied vendor history. | Supplier comparison |
| **9. Combine and select** | Collects specialist results. Filters out quotes that fail required checks, then selects the lowest-cost eligible supplier. If a supplier is ineligible, another eligible quote can be considered. | Provisional recommendation or no candidate |
| **10. Human approval** | Shows the provisional recommendation to a person. Approval is never inferred by the agents. | Pending, approved, or rejected |
| **11. Prepare mock order** | Returns a mock purchase order only after approval. It does not submit an order to a supplier. | Mock PO response |

### Specialist agents run together

Finance, Compliance, and Vendor Research do independent checks, so the Orchestrator can run them concurrently and then join their results.

```mermaid
flowchart LR
    A[Verified external sourcing need + quotes] --> B[Finance Agent]
    A --> C[Compliance Agent]
    A --> D[Vendor Research Agent]
    B --> E[Combine results]
    C --> E
    D --> E
    E --> F{All required checks available?}
    F -- No --> G[Report failure; do not recommend]
    F -- Yes --> H[Filter eligible suppliers]
    H --> I{Any eligible?}
    I -- No --> J[Return findings]
    I -- Yes --> K[Send recommendation for human review]
```

If an optional policy or contract search fails, the current coordinator retries Compliance without that optional search and returns a warning. If a required specialist still fails, it reports the failure and does not recommend a supplier.

## Decision rules

- **Missing item or quantity:** ask for clarification; do not source suppliers.
- **Verified stock is sufficient:** finish without supplier sourcing.
- **Stock is short:** compare quotes against the shortfall quantity.
- **No quotes:** return an awaiting-quotes result.
- **No budget or no quote that passes the checks:** do not recommend a supplier.
- **Different quote currencies:** do not compare them as if they were the same currency.
- **No eligible supplier:** return the findings for review; do not create an order.
- **Approval pending or rejected:** do not create an order.
- **Approval granted:** return a mock PO for the demo.

## State passed between nodes

In a LangGraph implementation, the nodes share a typed state object. A simplified shape would be:

```python
class ProcurementState(TypedDict, total=False):
    purchase_request_id: str
    request_text: str
    request_details: dict
    inventory_snapshot: dict
    inventory_assessment: dict
    previous_orders: list[dict]
    quotes: list[dict]
    finance_report: dict
    compliance_report: dict
    vendor_research_report: dict
    recommended_vendor: str | None
    approval_status: str
    mock_purchase_order: dict | None
    warnings: list[str]
    agent_errors: list[str]
    workflow_status: str
```

Each node should update only the fields it owns. For example, `check_inventory` writes `inventory_assessment`, while `run_finance` writes `finance_report`.

## Human-in-the-loop (HITL)

The approval step is the workflow pause point:

```mermaid
stateDiagram-v2
    [*] --> Evaluating
    Evaluating --> AwaitingApproval: eligible supplier found
    AwaitingApproval --> Rejected: reviewer rejects
    AwaitingApproval --> Approved: reviewer approves
    Approved --> MockOrderPrepared
    Rejected --> [*]
    MockOrderPrepared --> [*]
```

For a durable LangGraph HITL flow, the graph should pause at approval using an interrupt and a checkpointer, then resume with the reviewer’s decision. That lets the graph retain its state while waiting.

## How this relates to the current code

> **Implementation status:** the repository currently has a Python coordinator with LangGraph-like stages; it does **not** currently build a LangGraph `StateGraph`.

| Workflow responsibility | Current code |
|---|---|
| Coordinate the workflow | [`backend/app/agents/procurement.py`](../backend/app/agents/procurement.py) — `run_procurement_coordinator` |
| Parse request text, check inventory/history, delegate, request approval, make mock PO | [`backend/app/tools/orchestrator.py`](../backend/app/tools/orchestrator.py) |
| Finance specialist | [`backend/app/agents/finance.py`](../backend/app/agents/finance.py) |
| Compliance specialist | [`backend/app/agents/compliance.py`](../backend/app/agents/compliance.py) |
| Vendor Research specialist | [`backend/app/agents/vendor_research.py`](../backend/app/agents/vendor_research.py) |
| HTTP endpoint | `POST /api/agents/procurement/evaluate` |

For now, inventory, order history, budget snapshots, quotes, vendor facts, and approval decisions are supplied in the API request. Workflow state is not saved between calls. The approval is represented by resubmitting the request with `human_approval`; it is not yet a persistent LangGraph interrupt.

## Suggested next step

When the team is ready to adopt LangGraph, turn the stages above into `StateGraph` nodes and conditional edges, add a persistent checkpointer for approval pauses, and keep the specialist agents as callable node functions. The current coordinator provides the behavior and request/response models to migrate from.
