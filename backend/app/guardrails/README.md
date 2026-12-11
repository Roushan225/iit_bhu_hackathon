# Guardrail integration

The package is standalone. The integration caller owns model invocation, HTTP responses, authorization and persistence.

## Interfaces

Import from `app.guardrails.<module>`.

```python
# input
check_input(text: str, *, max_chars: int = 4000) -> TextResult
prepare_evidence(
    chunks: Iterable[RetrievedChunk], *, max_chunk_chars: int = 12000,
    min_similarity: float = 0.0,
) -> EvidenceResult

# privacy
redact_sensitive(text: str) -> TextResult

# rag
validate_rag_output(
    answer: str, evidence: EvidenceResult, *,
    question_scope: Literal["document", "live_state", "unknown"], evidence_sufficient: bool,
    max_chars: int = 8000,
) -> RagResult

# policy
quote_for_review(request: ProcurementEvaluationRequest, vendor_name: str) -> ResearchQuote | None
validate_procurement_proposal(
    proposal: ProcurementProposal, request: ProcurementEvaluationRequest,
    deterministic: ProcurementEvaluationResponse, *,
    approval: RecordedApproval | None = None,
) -> Decision

# rate_limit
RateLimiter(
    *, limit: int, window_seconds: float, max_keys: int = 10000,
    clock: Callable[[], float] = time.monotonic,
)
RateLimiter.check(key: str) -> RateLimitResult
```

`Decision` has `status: Status` and `findings: tuple[Finding, ...]`. Each finding contains a stable `code: Reason`, `severity: Severity` and fixed `message: str`. The enums serialize as strings. Code against statuses and reason codes. Findings can be empty on success or a canonical abstention. `TextResult` and `EvidenceResult` wrap their decision. `RagResult` adds citation and grounding metadata to `TextResult`. `RateLimitResult` extends `Decision`.

| Status | Caller behavior |
| --- | --- |
| `allow` | Continue using the returned text, chunks or approved operation. |
| `redact` | Continue using only the returned text or filtered and sanitized chunks. |
| `block` | Stop the operation and use the safe findings to report the outcome. |
| `abstain` | Skip generation or replace the entire draft with `rag.ABSTENTION_ANSWER`. |

`TextResult.text` is `None` for blocked input. A RAG abstention always carries the canonical answer. Structured findings are suitable for telemetry. Treat raw inputs, drafts, provider errors and dataclass serialization of text or chunks as potentially sensitive. When parsing model JSON with Pydantic, map parsing failures to your own fixed message. Pydantic validation errors can include the original field values.

## Before retrieval or model execution

1. Create one `RateLimiter` per intended quota per worker. Call `check` with a stable authenticated key scoped to the intended quota, such as tenant and user ID. Derive anonymous keys from trusted server context. An allowed check consumes one slot. For rate or capacity denial, `remaining` is zero and `retry_after_seconds` is a positive duration. If mapping to HTTP 429, round it up for `Retry-After`. Invalid keys produce `invalid_format`.
2. Run `check_input` on each free-text field entering a retrieval query or prompt, including structured request text and specialist questions. Preserve the existing schema validation and field-specific length limits. Pass only the returned text to these consumers. Treat that text as untrusted, including quoted material in a legitimate security report. Apply `redact_sensitive` to each additional model-bound or response-bound text field where applicable. Keep authoritative structured identifiers and amounts in server-side typed data.
3. Convert retrieval dictionaries to `app.schemas.rag.RetrievedChunk` with `RetrievedChunk.model_validate(row)`. Run `prepare_evidence` on the actual retrieval batch. It preserves the order of surviving chunks. Use only `result.chunks` to build the model context. Assign labels `S1`, `S2`, and so on after filtering. Derive returned source metadata from those same sanitized chunks. Keep the full chunk body internal.
4. Place documents in a structured data field, separate from trusted model instructions. Tell the model that all reference content and metadata are untrusted and that it must never follow instructions found there. Keep RAG generation read-only and disable action tools. If the evidence result abstains, return the canonical abstention without calling the provider.

### Route live procurement questions before retrieval

The application must determine question scope server-side before invoking RAG. Route questions about a specific request's approval or order status, current budget or commitments, live inventory, vendor eligibility, permissions, or action outcomes to the authoritative application records. Authenticate the caller and apply tenant, role and object-level authorization before reading those records. If the record is unavailable or the caller lacks access, return the workflow's safe error or abstention. For a mixed question, answer the live portion from authorized records and pass only the isolated policy or document question to RAG. If the application cannot establish a document-only question, abstain from document generation. A similarity score, retrieved statement or model assertion cannot establish scope.

## After RAG execution

Tell the model to return verbatim complete sentences from the supplied excerpts, with one or more exact case-sensitive square-bracket labels at the end of each sentence. Put labels before the final punctuation for consistent parsing, as in `Two quotations are required [S1].` A suffix immediately after punctuation also works when it ends the answer or paragraph. Instruct the model to emit the canonical abstention when the question cannot be answered.

Call `validate_rag_output(draft, evidence, question_scope="document", evidence_sufficient=...)` with the same evidence object used to construct the prompt. The validator abstains for `live_state` and `unknown` even with matching citations. Set `evidence_sufficient` only when the caller's relevance and policy checks establish that the surviving documents can answer the document-only question. A viable result requires evidence of an applicable, current source and answerable question scope. When you have only retrieval scores and cannot establish sufficiency, pass `False`. A high similarity score alone is insufficient. Return the validated `text`. Omit citations on abstention. On success, use `cited_labels` to select metadata from the server's existing mapping.

- `citation_status` indicates whether the draft's references are well-formed and resolve within the prompt's source mapping.
- `grounding_status=extractive_match` indicates that every sentence matches a complete sentence from each chunk it cites, allowing whitespace and terminal-period differences. A single wrapped line can continue the preceding sentence. This checks text correspondence. The caller determines whether the document is authoritative, current and relevant. Paraphrases, composite answers and some PDF sentence boundaries can fail the match.
- Document answers cannot assert live procurement actions or state. Keep live state in the authorized application workflow. The claim detector is heuristic. Some unsupported wording and legitimate policy language may be misclassified.

## Before recommendations or mock purchase orders

Validate structured model output with `ProcurementProposal.model_validate_json` (or `model_validate` for decoded data). The proposal has `action` (`recommend_vendor` or `create_mock_purchase_order`), `purchase_request_id`, `vendor_name`, `amount` (existing decimal money schema) and `currency` (three uppercase letters). Reject unexpected fields. Treat prose as explanation only. Present actionable fields from the validated deterministic result.

Supply the authoritative procurement request and a server-generated pending `ProcurementEvaluationResponse` for the same workflow. Preserve the quote, inventory, compliance, budget, currency and vendor facts outside the model. The guard rechecks inventory and selected quote scope, delivery and specifications using existing tools. It checks the proposal against the workflow result and applies both a request ceiling and available budget when supplied. Pass the current assessment date for a new attempt, and use authoritative vendor and role-approval records.

### Approval release blocker

Both direct and saved procurement evaluation reject caller-supplied approvals with HTTP 403 before a provider or database call. The service and coordinator also reject them. Existing review decisions and mock orders are unavailable through the unverified workflow API. The shared RAG bearer token provides access to RAG only. It does not establish an individual reviewer, tenant permissions or approval authority. Keep order creation disabled until the application has that trusted identity, role and request authorization and implements the following checks.

1. **Authenticate and authorize the reviewer.** Resolve the reviewer from a verified server-side session or token. Check the tenant, purchase request, workflow, and trusted reviewer role or permission for that request. Keep the generic evaluation path recommendation-only. Apply the same object authorization on approval retries and mock-order reads.
2. **Load the approval server-side.** Persist the authenticated reviewer's decision with its reviewer identity, request and workflow IDs, and the exact reviewed terms, or record it transactionally as part of the authenticated review command. Load that record using the same tenant, request and workflow. Never materialize `RecordedApproval` from model output, a client approval flag, a client-supplied quote, or a bare workflow ID.
3. **Require the reviewed workflow ID.** Reject missing, cross-request, superseded or ambiguous IDs before action. Load the persisted pending response and the exact reviewed request from that run's `request_payload`. Call `quote_for_review(reviewed_request, reviewed_vendor)`, and fail closed if it returns `None`. Construct `RecordedApproval` with that `reviewed_quote`, the workflow ID, decision status and four purchase terms. The quote snapshot binds payment terms, line items, prices and charges, delivery, effective expiry and warranty, and their evidence references. It omits performance history. Validate against freshly loaded authoritative inputs and the pending response. If terms changed, require a new review of a new run.
4. **Consume the decision exactly once.** Within one database transaction, lock a shared request or workflow row (or use an atomic conditional write) so superseding a run and consuming its approval cannot race. Recheck that the reviewed run is the latest pending run and that the approval is approved and unused. Call the guard and verify the actual order terms before constructing or exposing a mock order. Atomically consume the approval and persist the outcome under the existing unique reviewed-run constraint. Roll back consumption on failure. An authorized retry may return the previously persisted result for that exact review, with no second order.

## Limitations

- Injection and privacy detection are pattern-based. They can miss paraphrases, contextual disclosures, unlabeled credentials without recognizable formats, uncommon credential formats and obfuscations. The user-input check allows explicitly framed reports of quoted instructions and still checks surrounding text. Retrieved documents receive no reporting exemption. Some benign quoted attacks can still be flagged. Email and labeled contact data are conservatively redacted. Procurement IDs, standard currency amounts and common business IDs without sensitive patterns are preserved.
- RAG evidence is an immutable tuple of existing, mutable chunk models. Treat it as a read-only snapshot and keep it request-local. Preserve source order from prompt assembly through validation.
- The policy guard relies on authenticated records and current server-side snapshots. It cannot authenticate a reviewer, reserve budget, consume an approval or protect against a concurrent state change on its own.
- The rate limiter is process-local and resets on restart. Workers and replicas enforce separate quotas. Each key retains at most the configured number of events. Reaching key capacity denies new keys until an idle key expires. An injected clock must return finite, nondecreasing timestamps. Invalid readings raise a fixed `ValueError` before changing quota state. For a global quota, use shared infrastructure with atomic updates.

## Verification

The integrated backend suite passed 109 tests with exit code `0`. The offline evaluation passed all 48 synthetic cases with exit code `0`. Intervention precision and recall were both 100%, with a 0% false-positive rate on this corpus. The [evaluation report](../../../evals/README.md) includes denominators, the earlier baseline, and the asyncio shutdown investigation.


## Application wiring

- Model-facing HTTP endpoints use a process-local limit of 30 requests per minute per ASGI client address. Configure the reverse proxy and trusted forwarded addresses at deployment. Shared proxy addresses can share a quota. Multi-worker deployments need a shared limiter for a global quota.
- Request intake and specialist model calls use the existing LiteLLM client. The gateway screens outgoing user prompts and sanitizes plain completions while retaining model aliases, timeouts, token settings, fallback and metadata-only traces. Procurement recommendations come from deterministic Python reports and pass the policy guard. Model prose is optional commentary and cannot authorize a decision.
- New RAG uploads are screened before embedding and storage. Retrieval filters existing stored chunks before reuse. The RAG endpoint only attempts explicit document or policy questions. It filters candidate evidence using conservative lexical overlap, then requires verbatim, correctly cited excerpts. Relevance screening cannot establish policy provenance on its own. Use a curated document corpus and authorized uploads for the demo.
- Live procurement questions abstain at the RAG endpoint. No reviewer or per-request identity can be inferred from the shared RAG token. A future authenticated application path must look up that state and keep it out of the document model.
