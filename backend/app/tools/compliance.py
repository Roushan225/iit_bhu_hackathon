"""Rule-based compliance checks using explicit vendor facts and policy inputs."""

from __future__ import annotations

import re
from datetime import date
from decimal import Decimal

from app.schemas.compliance import (
    ApprovalRecord,
    ComplianceEvaluationRequest,
    ComplianceFinding,
    ComplianceVendor,
    VendorComplianceDecision,
)


def check_vendor_status(vendor: ComplianceVendor) -> ComplianceFinding:
    """Check the supplied vendor status; this does not query an external registry."""
    if vendor.status == "unknown":
        status = "needs_review"
        message = "Vendor status was not verified; check an authoritative vendor registry."
    elif not vendor.status_evidence_reference:
        status = "needs_review"
        message = "Vendor status has no supporting record reference; verify it against an authoritative source."
    elif vendor.status == "active":
        status = "pass"
        message = "Vendor is marked active in the referenced vendor record."
    else:
        status = "fail"
        message = f"Vendor is marked {vendor.status} in the referenced vendor record."
    return ComplianceFinding(
        code="vendor_status",
        status=status,
        message=message,
        vendor_name=vendor.vendor_name,
        evidence_reference=vendor.status_evidence_reference,
    )


def verify_certification(
    vendor: ComplianceVendor,
    required_name: str,
    *,
    assessment_date: date,
    expiry_required: bool,
) -> ComplianceFinding:
    """Check evidence for one required vendor certification."""
    record = next(
        (item for item in vendor.certifications if item.name.casefold() == required_name.casefold()),
        None,
    )
    if record is None:
        status = "needs_review"
        message = f"No evidence for required certification '{required_name}' was supplied."
    elif record.verification_status == "missing":
        if record.evidence_reference:
            status = "fail"
            message = f"Required certification '{required_name}' is marked missing in the referenced record."
        else:
            status = "needs_review"
            message = f"Certification '{required_name}' is marked missing, but no supporting record was referenced."
    elif record.verification_status != "verified":
        status = "needs_review"
        message = f"Certification '{required_name}' has not been verified."
    elif record.valid_until and record.valid_until < assessment_date:
        if record.evidence_reference:
            status = "fail"
            message = f"Certification '{required_name}' expired on {record.valid_until.isoformat()}."
        else:
            status = "needs_review"
            message = f"Certification '{required_name}' may have expired; its expiry date has no evidence reference."
    elif expiry_required and record.valid_until is None:
        status = "needs_review"
        message = f"Certification '{required_name}' has no expiry date to verify."
    elif not record.evidence_reference:
        status = "needs_review"
        message = f"Certification '{required_name}' has no supporting evidence reference."
    else:
        status = "pass"
        message = f"Certification '{required_name}' is verified and current."

    return ComplianceFinding(
        code="required_certification",
        status=status,
        message=message,
        vendor_name=vendor.vendor_name,
        evidence_reference=record.evidence_reference if record else None,
    )


def check_quote_validity(vendor: ComplianceVendor, *, assessment_date: date) -> ComplianceFinding:
    if vendor.quote_valid_until is None:
        status = "needs_review"
        message = "Quotation validity date was not supplied."
    elif vendor.quote_valid_until < assessment_date:
        if vendor.quote_evidence_reference:
            status = "fail"
            message = f"Quotation expired on {vendor.quote_valid_until.isoformat()}."
        else:
            status = "needs_review"
            message = "Quotation may be expired, but no source document was referenced."
    elif not vendor.quote_evidence_reference:
        status = "needs_review"
        message = "Quotation validity has no supporting document reference."
    else:
        status = "pass"
        message = f"Quotation is valid through {vendor.quote_valid_until.isoformat()}."
    return ComplianceFinding(
        code="quote_validity",
        status=status,
        message=message,
        vendor_name=vendor.vendor_name,
        evidence_reference=vendor.quote_evidence_reference,
    )


def check_warranty(
    vendor: ComplianceVendor, minimum_months: int
) -> ComplianceFinding:
    if vendor.warranty_months is None:
        status = "needs_review"
        message = "Quoted warranty duration was not supplied."
    elif vendor.warranty_months < minimum_months:
        if vendor.warranty_evidence_reference:
            status = "fail"
            message = (
                f"Quoted warranty is {vendor.warranty_months} months; "
                f"the policy requires at least {minimum_months}."
            )
        else:
            status = "needs_review"
            message = "Warranty may be below the policy minimum, but no quote evidence was referenced."
    elif not vendor.warranty_evidence_reference:
        status = "needs_review"
        message = "Warranty duration has no supporting quote reference."
    else:
        status = "pass"
        message = f"Quoted warranty meets the {minimum_months}-month minimum."
    return ComplianceFinding(
        code="warranty_requirement",
        status=status,
        message=message,
        vendor_name=vendor.vendor_name,
        evidence_reference=vendor.warranty_evidence_reference,
    )


def check_bid_count(
    actual_count: int, minimum_count: int, evidence_reference: str | None = None
) -> ComplianceFinding:
    if actual_count >= minimum_count:
        status = "pass"
        message = f"Received {actual_count} vendor quote(s); at least {minimum_count} are required."
    else:
        status = "fail"
        message = f"Received {actual_count} vendor quote(s); policy requires at least {minimum_count}."
    return ComplianceFinding(
        code="competitive_bidding",
        status=status,
        message=message,
        evidence_reference=evidence_reference,
    )


def check_required_approval(
    *, amount: Decimal | None, threshold: Decimal, role: str, approvals: list[ApprovalRecord]
) -> ComplianceFinding:
    """Check one approval threshold using the approval records in the request."""
    if amount is None:
        status = "needs_review"
        message = "Purchase amount is required to determine the approval level."
    elif amount < threshold:
        status = "pass"
        message = f"Purchase amount is below the {role} approval threshold."
    else:
        matching = [item for item in approvals if item.role.casefold() == role.casefold()]
        if any(item.status == "rejected" for item in matching):
            rejected = next(item for item in matching if item.status == "rejected")
            if rejected.evidence_reference:
                status = "fail"
                message = f"Required {role} approval was rejected."
            else:
                status = "needs_review"
                message = f"Required {role} approval is marked rejected but has no supporting record."
        elif any(item.status == "approved" for item in matching):
            approved = next(item for item in matching if item.status == "approved")
            if approved.evidence_reference:
                status = "pass"
                message = f"Required {role} approval is recorded."
            else:
                status = "needs_review"
                message = f"Required {role} approval is marked approved but has no supporting record."
        else:
            status = "needs_review"
            message = f"Required {role} approval is missing or still pending."
    evidence_reference = next(
        (item.evidence_reference for item in approvals if item.role.casefold() == role.casefold() and item.evidence_reference),
        None,
    )
    return ComplianceFinding(
        code="approval_requirement",
        status=status,
        message=message,
        evidence_reference=evidence_reference,
    )


def evaluate_compliance(request: ComplianceEvaluationRequest) -> list[ComplianceFinding]:
    """Run deterministic checks. Retrieved policy text is not treated as a rule."""
    findings: list[ComplianceFinding] = []
    requirements = request.requirements

    for vendor in request.vendors:
        findings.append(check_vendor_status(vendor))
        findings.append(check_quote_validity(vendor, assessment_date=request.assessment_date))
        if requirements:
            for certification in requirements.required_certifications:
                findings.append(
                    verify_certification(
                        vendor,
                        certification,
                        assessment_date=request.assessment_date,
                        expiry_required=requirements.certification_expiry_required,
                    )
                )
            if requirements.minimum_warranty_months is not None:
                findings.append(check_warranty(vendor, requirements.minimum_warranty_months))

    if not request.vendors:
        findings.append(
            ComplianceFinding(
                code="vendor_data",
                status="needs_review",
                message="No vendor or quotation records were supplied.",
            )
        )

    if requirements is None:
        findings.append(
            ComplianceFinding(
                code="policy_rules",
                status="needs_review",
                message="No structured procurement requirements were supplied; policy compliance cannot be determined.",
            )
        )
    else:
        if not requirements.policy_reference:
            findings.append(
                ComplianceFinding(
                    code="policy_reference",
                    status="needs_review",
                    message="Structured requirements have no policy ID, version, or source reference.",
                )
            )
        if requirements.minimum_bid_count is not None:
            evidenced_bids = [vendor for vendor in request.vendors if vendor.quote_evidence_reference]
            quote_references = "; ".join(
                vendor.quote_evidence_reference for vendor in evidenced_bids
            ) or None
            findings.append(
                check_bid_count(
                    len(evidenced_bids),
                    requirements.minimum_bid_count,
                    evidence_reference=quote_references,
                )
            )
        if requirements.approval_requirement is not None:
            rule = requirements.approval_requirement
            findings.append(
                check_required_approval(
                    amount=request.purchase_amount,
                    threshold=rule.amount_threshold,
                    role=rule.required_role,
                    approvals=request.approvals,
                )
            )

    return findings


_RISKY_CLAUSE_PATTERNS = (
    re.compile(r"\b(unlimited|uncapped)\s+(liability|damages)\b", re.IGNORECASE),
    re.compile(r"\b(auto(?:matic(?:ally)?)?[- ]renew(?:al|s)?)\b", re.IGNORECASE),
    re.compile(r"\bliquidated damages\b", re.IGNORECASE),
    re.compile(r"\btermination fee\b", re.IGNORECASE),
    re.compile(r"\bindemnif(?:y|ication)\b", re.IGNORECASE),
)


def build_vendor_compliance_decisions(
    vendors: list[ComplianceVendor],
    findings: list[ComplianceFinding],
) -> list[VendorComplianceDecision]:
    """Summarize per-vendor compliance verdicts with exact rule reasons and evidence refs."""
    by_vendor: dict[str, list[ComplianceFinding]] = {}
    ordered_names: list[str] = []
    seen_keys: set[str] = set()

    for vendor in vendors:
        key = vendor.vendor_name.casefold()
        if key not in seen_keys:
            seen_keys.add(key)
            ordered_names.append(vendor.vendor_name)

    for finding in findings:
        if not finding.vendor_name:
            continue
        key = finding.vendor_name.casefold()
        by_vendor.setdefault(key, []).append(finding)
        if key not in seen_keys:
            seen_keys.add(key)
            ordered_names.append(finding.vendor_name)

    def _format_check(item: ComplianceFinding) -> str:
        refs = [item.evidence_reference] if item.evidence_reference else []
        for ev in item.evidence:
            page_part = f", p.{ev.page_number}" if ev.page_number is not None else ""
            refs.append(f"{ev.filename}{page_part}")
        if refs:
            return f"{item.message} [Ref: {', '.join(dict.fromkeys(refs))}]"
        return item.message

    decisions: list[VendorComplianceDecision] = []
    for name in ordered_names:
        v_findings = by_vendor.get(name.casefold(), [])
        passed = [f for f in v_findings if f.status == "pass"]
        failed = [f for f in v_findings if f.status == "fail"]
        review = [f for f in v_findings if f.status == "needs_review"]

        refs: list[str] = []
        for f in v_findings:
            if f.evidence_reference and f.evidence_reference not in refs:
                refs.append(f.evidence_reference)
            for ev in f.evidence:
                label = f"{ev.filename} (p.{ev.page_number})" if ev.page_number is not None else ev.filename
                if label not in refs:
                    refs.append(label)

        if failed:
            decision = "rejected"
            summary = "Rejected: " + "; ".join(_format_check(item) for item in failed)
        elif review:
            decision = "review_required"
            summary = "Needs review: " + "; ".join(_format_check(item) for item in review)
        elif passed:
            decision = "approved"
            summary = f"Approved ({len(passed)}/{len(passed)} checks passed): " + "; ".join(
                item.message for item in passed
            )
        else:
            decision = "review_required"
            summary = "Needs review: No vendor compliance checks were evaluated."

        decisions.append(
            VendorComplianceDecision(
                vendor_name=name,
                decision=decision,
                summary_reason=summary,
                passed_checks=passed,
                failed_checks=failed,
                review_checks=review,
                evidence_references=refs,
            )
        )
    return decisions


def find_contract_clause_candidates(excerpt: str) -> list[str]:
    """Return keyword candidates for human review, not legal conclusions."""
    return sorted(
        {
            match.group(0)
            for pattern in _RISKY_CLAUSE_PATTERNS
            for match in pattern.finditer(excerpt)
        },
        key=str.casefold,
    )
