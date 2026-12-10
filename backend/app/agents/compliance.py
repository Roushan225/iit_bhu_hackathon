"""Compliance Agent: retrieve evidence, run explicit rules, and report findings."""

from __future__ import annotations

from app.core.config import Settings
from app.core.tracing import trace_inputs, traceable
from app.schemas.compliance import (
    ComplianceEvaluationRequest,
    ComplianceEvaluationResponse,
    ComplianceEvidence,
    ComplianceFinding,
)
from app.services.rag.retrieval import retrieve_chunks
from app.tools.compliance import evaluate_compliance, find_contract_clause_candidates


async def _search_evidence(
    question: str, *, source_type: str, settings: Settings
) -> list[ComplianceEvidence]:
    """Search the shared RAG index and preserve document/page references."""
    result = await retrieve_chunks(question, top_k=5, settings=settings)
    return [
        ComplianceEvidence(
            source_type=source_type,
            document_id=match["document_id"],
            filename=match["filename"],
            page_number=match["page_number"],
            excerpt=match["chunk_text"],
            similarity_score=match["similarity_score"],
        )
        for match in result["results"]
    ]


async def search_policy(question: str, settings: Settings) -> list[ComplianceEvidence]:
    """Retrieve candidate procurement policy passages from RAG."""
    return await _search_evidence(
        f"Company procurement policy requirements: {question}",
        source_type="policy",
        settings=settings,
    )


async def search_contract(question: str, settings: Settings) -> list[ComplianceEvidence]:
    """Retrieve candidate vendor contract passages from RAG."""
    return await _search_evidence(
        f"Vendor contract clauses warranty indemnity liability renewal termination: {question}",
        source_type="contract",
        settings=settings,
    )


@traceable(name="Compliance Agent", run_type="chain", process_inputs=trace_inputs)
async def run_compliance_agent(
    request: ComplianceEvaluationRequest, settings: Settings
) -> ComplianceEvaluationResponse:
    findings = evaluate_compliance(request)
    warnings: list[str] = []
    policy_sources: list[ComplianceEvidence] = []
    contract_sources: list[ComplianceEvidence] = []

    if request.policy_question:
        policy_sources = await search_policy(request.policy_question, settings)
        warnings.append(
            "Policy search returns candidate passages only; compliance decisions use the explicit structured requirements."
        )
        if not policy_sources:
            warnings.append("No matching policy passages were found in the RAG index.")

    if request.contract_question:
        contract_sources = await search_contract(request.contract_question, settings)
        warnings.append(
            "Contract search is not limited to a contract collection. Confirm each source against the original contract."
        )
        if not contract_sources:
            warnings.append("No matching contract passages were found in the RAG index.")
        for source in contract_sources:
            candidates = find_contract_clause_candidates(source.excerpt)
            if candidates:
                findings.append(
                    ComplianceFinding(
                        code="contract_clause_candidate",
                        status="needs_review",
                        message=(
                            "Potential clause term(s) for legal or procurement review: "
                            + ", ".join(candidates)
                            + ". A keyword match is not a legal conclusion."
                        ),
                        evidence=[source],
                    )
                )
        if contract_sources:
            warnings.append(
                "The clause scan only flags configured keywords; absence of a match does not mean the contract is risk-free."
            )

    if not any(finding.code == "policy_rules" for finding in findings) and not request.policy_question:
        warnings.append("No policy search was requested; use the policy source and structured rule set for this review.")

    if any(finding.status == "fail" for finding in findings):
        overall_status = "non_compliant"
    elif any(finding.status == "needs_review" for finding in findings):
        overall_status = "review_required"
    else:
        overall_status = "compliant"

    return ComplianceEvaluationResponse(
        purchase_request_id=request.purchase_request_id,
        assessment_date=request.assessment_date,
        policy_reference=request.requirements.policy_reference if request.requirements else None,
        overall_status=overall_status,
        findings=findings,
        policy_sources=policy_sources,
        contract_sources=contract_sources,
        warnings=warnings,
    )
