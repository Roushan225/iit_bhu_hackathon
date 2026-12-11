import {
  AlertTriangle,
  Boxes,
  CheckCircle2,
  CircleDollarSign,
  Cpu,
  Info,
  LifeBuoy,
  ShieldCheck,
  Store,
  UserCheck,
  Wrench,
  XCircle,
} from 'lucide-react';
import Badge from '../common/Badge';
import { formatCurrency } from '../../utils/formatters';

const AGENT_META = {
  orchestrator: {
    name: 'Procurement Orchestrator',
    role: 'LangGraph Supervisor & Intake',
    icon: Cpu,
    tools: ['parse_purchase_request', 'route_specialists', 'synthesize_recommendation'],
    description:
      'Coordinates specialist execution order, evaluates missing requirements, enforces recovery loops, and gates final purchase orders on human approval.',
  },
  inventory: {
    name: 'Inventory Sage',
    role: 'Warehouse Stock Verification',
    icon: Boxes,
    tools: ['query_inventory_sku', 'compute_unreserved_stock', 'check_fulfillment_gap'],
    description:
      'Checks Supabase warehouse stock levels and unreserved fulfillable quantities before initiating external supplier sourcing.',
  },
  vendor_research: {
    name: 'Vendor Scout',
    role: 'Supplier & Catalogue Discovery',
    icon: Store,
    tools: ['search_registered_vendors', 'match_catalogue_offers', 'rank_historical_orders'],
    description:
      'Discovers matching registered suppliers, active catalogue offers, and past order benchmarks while flagging incomplete commercial terms.',
  },
  finance: {
    name: 'Finance Guard',
    role: 'Landed Cost & Budget Audit',
    icon: CircleDollarSign,
    tools: ['verify_quote_arithmetic', 'calculate_landed_cost', 'check_budget_cap'],
    description:
      'Recomputes subtotal, tax, and shipping totals, detects pricing discrepancies, and checks remaining budget headroom.',
  },
  compliance: {
    name: 'Compliance Sentinel',
    role: 'Policy Guardrails & RAG Evidence',
    icon: ShieldCheck,
    tools: ['verify_multi_quote_rule', 'retrieve_policy_chunks', 'audit_vendor_eligibility'],
    description:
      'Validates multi-quote rules, payment terms, GST/vendor eligibility, and retrieves grounded policy citations via pgvector RAG.',
  },
  recovery: {
    name: 'Recovery Handler',
    role: 'Inline Missing-Data Resolution',
    icon: LifeBuoy,
    tools: ['request_stock_confirmation', 'collect_offer_terms', 'resume_workflow_run'],
    description:
      'Captures missing warehouse stock counts or unconfirmed supplier terms inline and automatically resumes the paused workflow.',
  },
  human_approval: {
    name: 'Human Approval Gate',
    role: 'Mandatory Sign-off & Simulated PO',
    icon: UserCheck,
    tools: ['record_human_decision', 'issue_mock_purchase_order'],
    description:
      'Prevents autonomous PO creation by requiring explicit human review and sign-off on the provisional recommendation.',
  },
};

function finding(text, tone = 'info') {
  return { text, tone };
}

function extractAgentInspect(agentId, result, working) {
  if (working) {
    return {
      status: 'Running',
      variant: 'sky',
      findings: [finding('Agent evaluation is currently running against backend records…', 'info')],
      warnings: [],
    };
  }

  if (!result) {
    return {
      status: 'Idle',
      variant: 'slate',
      findings: [finding('No active evaluation run selected. Select a request and click Run Evaluation to inspect live outputs.', 'info')],
      warnings: [],
    };
  }

  switch (agentId) {
    case 'orchestrator':
      return {
        status: result.workflow_status?.replaceAll('_', ' ') || 'evaluated',
        variant:
          result.workflow_status === 'mock_purchase_order_created'
            ? 'teal'
            : result.workflow_status === 'specialist_failure' || result.workflow_status === 'approval_rejected'
            ? 'rose'
            : 'violet',
        findings: [
          finding(`Intake status: ${result.intake_status}`, result.intake_status === 'ready' ? 'success' : 'warning'),
          result.recommended_vendor
            ? finding(`Recommended vendor: ${result.recommended_vendor}`, 'success')
            : finding('No clear candidate selected yet.', 'warning'),
          result.rationale ? finding(result.rationale, 'info') : null,
        ].filter(Boolean),
        warnings: [...(result.agent_errors || []), ...(result.warnings || [])],
      };

    case 'inventory': {
      const inv = result.inventory;
      return {
        status: inv?.status || 'checked',
        variant: inv?.status === 'sufficient' ? 'teal' : inv ? 'amber' : 'slate',
        findings: inv
          ? [
              finding(
                inv.message,
                inv.status === 'sufficient' ? 'success' : inv.status === 'partial' ? 'warning' : 'error'
              ),
              inv.requested_quantity != null ? finding(`Requested: ${inv.requested_quantity} units`, 'info') : null,
              inv.available_quantity != null ? finding(`Available: ${inv.available_quantity} units`, 'info') : null,
              inv.external_quantity_needed != null
                ? finding(`External needed: ${inv.external_quantity_needed} units`, inv.external_quantity_needed > 0 ? 'warning' : 'success')
                : null,
              inv.evidence_reference ? finding(`Evidence: ${inv.evidence_reference}`, 'info') : null,
            ].filter(Boolean)
          : [finding('Inventory snapshot unavailable.', 'warning')],
        warnings: [],
      };
    }

    case 'vendor_research': {
      const vr = result.vendor_research;
      const quotes = vr?.quotes || [];
      return {
        status:
          result.workflow_status === 'internal_inventory_available'
            ? 'bypassed'
            : `${quotes.length} quote(s)`,
        variant:
          result.workflow_status === 'internal_inventory_available'
            ? 'slate'
            : quotes.length >= 2
            ? 'teal'
            : quotes.length > 0
            ? 'amber'
            : 'slate',
        findings: [
          result.workflow_status === 'internal_inventory_available'
            ? finding('External sourcing skipped because internal stock satisfies demand.', 'info')
            : null,
          vr?.lowest_cost_vendor ? finding(`Lowest quoted vendor: ${vr.lowest_cost_vendor}`, 'success') : null,
          ...quotes.map((q) =>
            finding(
              `${q.vendor_name}: ${formatCurrency(q.calculated_total, false, q.currency)} · ${
                q.delivery_days != null ? `${q.delivery_days}d` : 'Lead time TBD'
              }`,
              'info'
            )
          ),
          ...(result.previous_order_matches || []).map((p) =>
            finding(`Prior order match: ${p.vendor_name} (${p.quantity} × ${formatCurrency(p.unit_price, false, p.currency)})`, 'info')
          ),
        ].filter(Boolean),
        warnings: vr?.warnings || [],
      };
    }

    case 'finance': {
      const fin = result.finance;
      return {
        status: fin?.budget?.status?.replaceAll('_', ' ') || 'standby',
        variant:
          fin?.budget?.status === 'within_budget'
            ? 'teal'
            : fin?.budget?.status === 'over_budget'
            ? 'rose'
            : fin
            ? 'amber'
            : 'slate',
        findings: fin
          ? [
              fin.budget
                ? finding(
                    `Remaining budget: ${formatCurrency(fin.budget.remaining_amount, false, fin.budget.currency)}`,
                    fin.budget.status === 'within_budget' ? 'success' : 'error'
                  )
                : finding('Budget headroom evaluated.', 'info'),
              fin.lowest_cost_vendor ? finding(`Lowest landed cost: ${fin.lowest_cost_vendor}`, 'success') : null,
              ...(fin.quotes || []).map((q) =>
                finding(
                  `${q.vendor_name}: calc ${formatCurrency(q.calculated_total, false, q.currency)} vs stated ${formatCurrency(
                    q.stated_total,
                    false,
                    q.currency
                  )}${q.discrepancies?.length ? ` (${q.discrepancies.join('; ')})` : ''}`,
                  q.discrepancies?.length ? 'warning' : 'success'
                )
              ),
            ].filter(Boolean)
          : [finding('Finance Guard runs once verified supplier quotes are available.', 'info')],
        warnings: fin?.warnings || [],
      };
    }

    case 'compliance': {
      const comp = result.compliance;
      return {
        status: comp?.overall_status?.replaceAll('_', ' ') || 'standby',
        variant:
          comp?.overall_status === 'compliant'
            ? 'teal'
            : comp?.overall_status === 'non_compliant'
            ? 'rose'
            : comp
            ? 'amber'
            : 'slate',
        findings: comp
          ? (comp.findings || []).map((f) =>
              finding(
                `[${f.status}] ${f.code || 'Rule'}: ${f.message}`,
                f.status === 'passed' ? 'success' : f.status === 'failed' ? 'error' : 'warning'
              )
            )
          : [finding('Compliance Sentinel runs once supplier quotes are ready for policy audit.', 'info')],
        warnings: comp?.warnings || [],
      };
    }

    case 'recovery': {
      const missing = result.missing_requirements || [];
      const candidates = result.pending_candidates || [];
      const active = missing.length > 0 || candidates.length > 0;
      return {
        status: active ? 'recovery active' : 'clear',
        variant: active ? 'violet' : 'teal',
        findings: active
          ? [
              ...missing.map((m) => finding(`Missing requirement: ${m.replaceAll('_', ' ')}`, 'warning')),
              ...candidates.map((c) => finding(`Pending candidate: ${c.vendor_name} — ${c.reason}`, 'warning')),
            ]
          : [finding('No inline missing-data blockers for this run.', 'success')],
        warnings: [],
      };
    }

    case 'human_approval':
    default:
      return {
        status: result.approval?.status?.replaceAll('_', ' ') || 'pending',
        variant:
          result.workflow_status === 'mock_purchase_order_created'
            ? 'teal'
            : result.workflow_status === 'approval_rejected'
            ? 'rose'
            : result.workflow_status === 'awaiting_human_approval'
            ? 'amber'
            : 'slate',
        findings: [
          finding(
            result.approval?.message || 'Human-in-the-loop gate armed.',
            result.workflow_status === 'mock_purchase_order_created'
              ? 'success'
              : result.workflow_status === 'approval_rejected'
              ? 'error'
              : result.workflow_status === 'awaiting_human_approval'
              ? 'warning'
              : 'info'
          ),
          result.mock_purchase_order
            ? finding(
                `Simulated PO ${result.mock_purchase_order.order_id} (${formatCurrency(
                  result.mock_purchase_order.amount,
                  false,
                  result.mock_purchase_order.currency
                )})`,
                'success'
              )
            : null,
        ].filter(Boolean),
        warnings: [],
      };
  }
}

function FindingIcon({ tone }) {
  if (tone === 'success') return <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#2DD4BF]" />;
  if (tone === 'warning') return <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />;
  if (tone === 'error') return <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-400" />;
  return <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sky-400" />;
}

export default function AgentDetailsPanel({ agentId = 'orchestrator', result, working = false }) {
  const meta = AGENT_META[agentId] || AGENT_META.orchestrator;
  const Icon = meta.icon;
  const details = extractAgentInspect(agentId, result, working);

  return (
    <aside
      aria-label="Selected Agent Inspector"
      className="flex flex-col space-y-4 rounded-2xl border border-white/[0.08] bg-[#0D0F14] p-5"
    >
      <div className="flex items-start justify-between gap-3 border-b border-white/[0.07] pb-4">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#2DD4BF]/30 bg-[#2DD4BF]/10 text-[#2DD4BF]">
            <Icon className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="micro-label text-[#A78BFA]">AGENT INSPECTOR</p>
            <h3 className="truncate font-display text-sm font-bold text-white">{meta.name}</h3>
            <p className="truncate text-[11px] text-slate-400">{meta.role}</p>
          </div>
        </div>
        <Badge variant={details.variant} dot>
          {details.status}
        </Badge>
      </div>

      <p className="text-xs leading-relaxed text-slate-400">{meta.description}</p>

      <div className="space-y-2 rounded-xl border border-white/[0.07] bg-[#06070A] p-3.5">
        <p className="micro-label text-slate-400">OBSERVED OUTPUT &amp; FINDINGS</p>
        <ul className="space-y-2 text-xs text-slate-200">
          {details.findings.length === 0 ? (
            <li className="text-slate-500">No output recorded for this stage.</li>
          ) : (
            details.findings.map((item, idx) => (
              <li key={idx} className="flex items-start gap-2 leading-relaxed">
                <FindingIcon tone={item.tone} />
                <span>{item.text}</span>
              </li>
            ))
          )}
        </ul>
      </div>

      {details.warnings.length > 0 && (
        <div className="space-y-1.5 rounded-xl border border-amber-400/30 bg-amber-400/[0.08] p-3.5">
          <p className="flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-amber-300">
            <AlertTriangle className="h-3.5 w-3.5" />
            Warnings &amp; Exceptions
          </p>
          <ul className="space-y-1 text-xs text-amber-200">
            {details.warnings.map((w, idx) => (
              <li key={idx}>• {w}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="space-y-2 pt-1">
        <p className="flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-slate-400">
          <Wrench className="h-3 w-3 text-[#A78BFA]" />
          Agent Capabilities
        </p>
        <div className="flex flex-wrap gap-1.5">
          {meta.tools.map((tool) => (
            <span
              key={tool}
              className="rounded-lg border border-white/[0.08] bg-[#06070A] px-2.5 py-1 font-mono text-[10px] text-slate-300"
            >
              {tool}()
            </span>
          ))}
        </div>
      </div>
    </aside>
  );
}
