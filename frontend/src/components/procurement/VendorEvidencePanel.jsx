import { AlertOctagon, CheckCircle2, Clock, FileText, ShieldAlert, ShieldCheck } from 'lucide-react';
import Badge from '../common/Badge';
import { getStatusVariant } from '../../utils/formatters';

function DecisionIcon({ decision }) {
  if (decision === 'approved') {
    return <CheckCircle2 className="h-4 w-4 shrink-0 text-[#175240]" aria-hidden="true" />;
  }
  if (decision === 'rejected') {
    return <AlertOctagon className="h-4 w-4 shrink-0 text-rose-600" aria-hidden="true" />;
  }
  return <Clock className="h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />;
}

function CheckLabel(check) {
  if (typeof check === 'string') return check;
  if (!check || typeof check !== 'object') return '';
  return check.message || check.code || '';
}

function CheckRef(check) {
  if (!check || typeof check !== 'object') return null;
  return check.evidence_reference || null;
}

export default function VendorEvidencePanel({
  vendorDecisions = [],
  excludedVendors = [],
  findings = [],
  title = 'Evidence-Backed Compliance & Exclusion Verdicts',
}) {
  const hasDecisions = Array.isArray(vendorDecisions) && vendorDecisions.length > 0;
  const hasExcluded = Array.isArray(excludedVendors) && excludedVendors.length > 0;

  if (!hasDecisions && !hasExcluded) {
    return null;
  }

  const decisionVendors = new Set(
    (vendorDecisions || []).map((item) => (item.vendor_name || '').toLowerCase())
  );
  const additionalExclusions = (excludedVendors || []).filter(
    (item) =>
      !(item.stage === 'compliance' && decisionVendors.has((item.vendor_name || '').toLowerCase()))
  );

  const findingsByVendor = new Map();
  for (const finding of findings || []) {
    if (!finding?.vendor_name) continue;
    const key = finding.vendor_name.toLowerCase();
    if (!findingsByVendor.has(key)) findingsByVendor.set(key, []);
    findingsByVendor.get(key).push(finding);
  }

  return (
    <div className="rounded-2xl border border-[#E5EAE7] bg-white p-5 shadow-2xs space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-[#175240]" aria-hidden="true" />
          <h3 className="font-display text-sm font-bold text-[#16231E]">{title}</h3>
        </div>
        <span className="text-[11px] font-medium text-slate-400">
          Every verdict cites exact rule &amp; document evidence
        </span>
      </div>

      {hasDecisions && (
        <div className="space-y-3">
          {vendorDecisions.map((item) => {
            const vendorFindings = findingsByVendor.get((item.vendor_name || '').toLowerCase()) || [];
            const ragEvidence = vendorFindings.flatMap((f) => f.evidence || []);
            const borderTone =
              item.decision === 'rejected'
                ? 'border-rose-200 bg-rose-50/40'
                : item.decision === 'review_required'
                  ? 'border-amber-200 bg-amber-50/40'
                  : 'border-[#DCE5DF] bg-[#F7FAF8]';

            return (
              <div key={item.vendor_name} className={`rounded-xl border p-4 ${borderTone}`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <DecisionIcon decision={item.decision} />
                    <span className="font-semibold text-sm text-[#16231E]">{item.vendor_name}</span>
                  </div>
                  <Badge variant={getStatusVariant(item.decision === 'approved' ? 'approved' : item.decision === 'rejected' ? 'rejected' : 'under review')} dot>
                    {item.decision.replaceAll('_', ' ')}
                  </Badge>
                </div>

                <p className="mt-2 text-xs leading-relaxed text-slate-700">{item.summary_reason}</p>

                {item.failed_checks?.length > 0 && (
                  <ul className="mt-2.5 space-y-1">
                    {item.failed_checks.map((check, idx) => (
                      <li
                        key={idx}
                        className="rounded-lg border border-rose-200/80 bg-white px-2.5 py-1.5 text-xs text-rose-800"
                      >
                        <strong className="font-semibold">Failed:</strong> {CheckLabel(check)}
                        {CheckRef(check) && (
                          <code className="ml-1.5 rounded bg-rose-50 px-1.5 py-0.5 font-mono text-[10px] text-rose-700">
                            {CheckRef(check)}
                          </code>
                        )}
                      </li>
                    ))}
                  </ul>
                )}

                {item.review_checks?.length > 0 && (
                  <ul className="mt-2 space-y-1">
                    {item.review_checks.map((check, idx) => (
                      <li
                        key={idx}
                        className="rounded-lg border border-amber-200/80 bg-white px-2.5 py-1.5 text-xs text-amber-800"
                      >
                        <strong className="font-semibold">Review:</strong> {CheckLabel(check)}
                        {CheckRef(check) && (
                          <code className="ml-1.5 rounded bg-amber-50 px-1.5 py-0.5 font-mono text-[10px] text-amber-800">
                            {CheckRef(check)}
                          </code>
                        )}
                      </li>
                    ))}
                  </ul>
                )}

                {item.passed_checks?.length > 0 && (
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {item.passed_checks.map((check, idx) => (
                      <span
                        key={idx}
                        className="inline-flex items-center gap-1 rounded-md border border-teal-200/80 bg-teal-50/70 px-2 py-0.5 text-[11px] font-medium text-teal-800"
                      >
                        <CheckCircle2 className="h-3 w-3 shrink-0" aria-hidden="true" />
                        {CheckLabel(check)}
                      </span>
                    ))}
                  </div>
                )}

                {item.evidence_references?.length > 0 && (
                  <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      <FileText className="h-3 w-3" aria-hidden="true" />
                      Evidence:
                    </span>
                    {item.evidence_references.map((ref) => (
                      <code
                        key={ref}
                        className="rounded bg-white px-2 py-0.5 font-mono text-[11px] text-[#175240] ring-1 ring-[#CEE2D8]"
                      >
                        {ref}
                      </code>
                    ))}
                  </div>
                )}

                {ragEvidence.length > 0 && (
                  <div className="mt-2.5 space-y-1.5">
                    {ragEvidence.map((ev, idx) => (
                      <blockquote
                        key={idx}
                        className="rounded-r-lg border-l-2 border-[#175240] bg-white px-3 py-1.5 text-xs text-[#52635D]"
                      >
                        {ev.filename
                          ? `${ev.filename}${ev.page_number ? `, p.${ev.page_number}` : ''}: `
                          : ''}
                        {ev.excerpt}
                      </blockquote>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {additionalExclusions.length > 0 && (
        <div className="space-y-2 border-t border-slate-100 pt-3">
          <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
            <ShieldAlert className="h-3.5 w-3.5 text-rose-600" aria-hidden="true" />
            Excluded Suppliers
          </div>
          {additionalExclusions.map((excl) => (
            <div
              key={`${excl.vendor_name}-${excl.stage}`}
              className="rounded-xl border border-rose-200 bg-rose-50/40 p-3 text-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <strong className="text-[#16231E]">{excl.vendor_name}</strong>
                <Badge variant="rose">{excl.stage.replaceAll('_', ' ')}</Badge>
              </div>
              <p className="mt-1 text-slate-700">{excl.reason}</p>
              {excl.evidence_references?.length > 0 && (
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {excl.evidence_references.map((ref) => (
                    <code
                      key={ref}
                      className="rounded bg-white px-2 py-0.5 font-mono text-[11px] text-[#175240] ring-1 ring-[#CEE2D8]"
                    >
                      {ref}
                    </code>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
