import { Link } from 'react-router-dom';
import { AlertTriangle, ArrowUpRight, Bot, RefreshCw, ShieldAlert, ShieldCheck } from 'lucide-react';
import Badge from '../components/common/Badge';
import Button from '../components/common/Button';
import { Card, CardHeader } from '../components/common/Card';
import PageHeader from '../components/common/PageHeader';
import { EmptyState, ErrorBanner, LoadingSkeleton } from '../components/common/StateFeedback';
import VendorEvidencePanel from '../components/procurement/VendorEvidencePanel';
import { useWorkflowHistory } from '../hooks/useWorkflowHistory';
import { getStatusVariant } from '../utils/formatters';

export default function Compliance() {
  const { workflows, loading, error, load } = useWorkflowHistory();

  const reports = workflows
    .filter((item) => item.response?.compliance)
    .map((item) => ({
      id: item.workflowId,
      request: item.response.purchase_request_id,
      compliance: item.response.compliance,
      excludedVendors: item.response.excluded_vendors || [],
    }));

  return (
    <section className="space-y-6">
      <PageHeader
        eyebrow="Policy & Risk"
        title="Compliance Assessments"
        badge={
          !loading && !error ? (
            <Badge variant="teal" dot>
              {reports.length} reviews
            </Badge>
          ) : null
        }
        subtitle="Policy findings, rule checks, and cited document evidence returned by saved agent evaluations."
        actions={
          <Button variant="secondary" onClick={load} loading={loading}>
            <RefreshCw className={`h-3.5 w-3.5 text-[#5B21B6] ${loading ? 'hidden' : ''}`} />
            Refresh
          </Button>
        }
      />

      {error && <ErrorBanner title="Could not load compliance results" message={error} onRetry={load} />}

      {!error && loading && (
        <Card>
          <LoadingSkeleton rows={4} />
        </Card>
      )}

      {!error && !loading && reports.length === 0 && (
        <Card>
          <EmptyState
            icon={ShieldAlert}
            title="No compliance assessments saved yet"
            description="Run a procurement workflow to verify vendor eligibility and policy adherence."
            action={
              <Button to="/ai-workspace" variant="primary" size="sm">
                <Bot className="h-3.5 w-3.5" />
                Open AI Workspace
              </Button>
            }
          />
        </Card>
      )}

      {!error && !loading && reports.length > 0 && (
        <div className="space-y-5">
          {reports.map(({ id, request, compliance, excludedVendors }) => {
            const overall = compliance.overall_status || 'Unknown';
            return (
              <Card key={id} hover className="overflow-hidden">
                <CardHeader
                  title={
                    <Link
                      to={'/ai-workspace?request=' + encodeURIComponent(request)}
                      className="inline-flex items-center gap-1.5 text-[#0F172A] transition-colors hover:text-[#5B21B6]"
                    >
                      <span>Request {request}</span>
                      <ArrowUpRight className="h-4 w-4 text-[#5B21B6]" aria-hidden="true" />
                    </Link>
                  }
                  subtitle={`Policy reference: ${compliance.policy_reference || 'Not provided'} · ${id}`}
                  action={
                    <Badge variant={getStatusVariant(overall.replaceAll('_', ' '))} dot>
                      <ShieldCheck className="h-3 w-3" />
                      {overall.replaceAll('_', ' ')}
                    </Badge>
                  }
                />

                <div className="space-y-4 p-6">
                  {(compliance.vendor_decisions?.length > 0 || excludedVendors.length > 0) && (
                    <VendorEvidencePanel
                      vendorDecisions={compliance.vendor_decisions || []}
                      excludedVendors={excludedVendors}
                      findings={compliance.findings || []}
                    />
                  )}
                  <ul className="space-y-3">
                    {(compliance.findings || []).map((finding, i) => (
                      <li
                        key={`${finding.code}-${i}`}
                        className="rounded-2xl border border-[#E6ECF5] bg-[#F8FAFD] p-4 transition-colors hover:bg-white"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <strong className="font-mono text-xs font-bold text-[#0F172A]">
                            {finding.code || 'Finding'}
                          </strong>
                          <Badge variant={getStatusVariant(finding.status)} dot>
                            {finding.status}
                          </Badge>
                        </div>
                        <p className="mt-2 text-sm leading-relaxed text-slate-700">{finding.message}</p>
                        {finding.vendor_name && (
                          <p className="mt-1.5 text-xs font-medium text-slate-500">
                            Vendor: <span className="text-[#0F172A]">{finding.vendor_name}</span>
                          </p>
                        )}
                        {(finding.evidence || []).map((evidence, index) => (
                          <blockquote
                            key={index}
                            className="mt-2.5 rounded-r-xl border-l-2 border-[#0D9488] bg-white px-3.5 py-2 text-xs text-slate-600 shadow-2xs"
                          >
                            {evidence.filename
                              ? `${evidence.filename}${evidence.page_number ? `, page ${evidence.page_number}` : ''}: `
                              : ''}
                            {evidence.excerpt}
                          </blockquote>
                        ))}
                      </li>
                    ))}
                  </ul>

                  {(compliance.warnings || []).length > 0 && (
                    <div className="rounded-2xl border border-amber-200 bg-amber-50/80 p-4 text-xs text-amber-800">
                      <div className="mb-1 flex items-center gap-1.5 font-bold text-amber-900">
                        <AlertTriangle className="h-3.5 w-3.5 text-amber-600" aria-hidden="true" />
                        Warnings
                      </div>
                      {compliance.warnings.map((warning, i) => (
                        <p key={i} className="mt-0.5">
                          {warning}
                        </p>
                      ))}
                    </div>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </section>
  );
}
