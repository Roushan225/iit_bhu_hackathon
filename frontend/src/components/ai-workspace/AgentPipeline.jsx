import { useState } from 'react';
import {
  Boxes,
  CheckCircle2,
  CircleDollarSign,
  ClipboardCheck,
  Search,
  ShieldCheck,
  Store,
  Terminal,
  AlertTriangle,
} from 'lucide-react';

function nodeStateFromResult(result, liveState, key) {
  if (liveState?.running) {
    return liveState.nodes[key] || 'idle';
  }
  if (!result) return 'idle';

  if (key === 'intake') {
    if (result.intake_status === 'clarification_required') return 'attention';
    if (result.inventory?.status === 'unavailable' || result.inventory?.status === 'item_mismatch') {
      return 'attention';
    }
    return 'done';
  }
  if (key === 'sourcing') {
    if (result.inventory?.status === 'sufficient') return 'skipped';
    if (result.workflow_status === 'awaiting_supplier_quotes') return 'attention';
    if ((result.vendor_research?.quotes?.length || 0) > 0) return 'done';
    return 'attention';
  }
  if (key === 'Finance Agent') {
    if (result.inventory?.status === 'sufficient') return 'skipped';
    if (!result.finance) return result.workflow_status === 'specialist_failure' ? 'error' : 'idle';
    return result.finance.budget?.status === 'within_budget' ? 'done' : 'attention';
  }
  if (key === 'Compliance Agent') {
    if (result.inventory?.status === 'sufficient') return 'skipped';
    if (!result.compliance) return result.workflow_status === 'specialist_failure' ? 'error' : 'idle';
    return result.compliance.overall_status === 'compliant' ? 'done' : 'attention';
  }
  if (key === 'Vendor Research Agent') {
    if (result.inventory?.status === 'sufficient') return 'skipped';
    if (!result.vendor_research) return result.workflow_status === 'specialist_failure' ? 'error' : 'idle';
    return (result.vendor_research.quotes?.length || 0) > 0 ? 'done' : 'attention';
  }
  if (key === 'approval') {
    if (result.workflow_status === 'mock_purchase_order_created') return 'done';
    if (result.workflow_status === 'awaiting_human_approval') return 'running';
    if (result.workflow_status === 'approval_rejected') return 'attention';
    return 'idle';
  }
  return 'idle';
}

function NodeCard({ icon: Icon, title, subtitle, state }) {
  return (
    <div className="pipeline-node" data-state={state}>
      <div className="pipeline-node-head">
        <span className="pipeline-icon">
          <Icon size={16} aria-hidden="true" />
        </span>
        <span className="pipeline-status-dot" aria-hidden="true" />
      </div>
      <p className="pipeline-title">{title}</p>
      <p className="pipeline-sub">{subtitle}</p>
    </div>
  );
}

export default function AgentPipeline({ result, liveState, logs = [] }) {
  const [showLogs, setShowLogs] = useState(false);
  const isStreaming = Boolean(liveState?.running);
  const terminalVisible = isStreaming || showLogs;

  const intakeState = nodeStateFromResult(result, liveState, 'intake');
  const sourcingState = nodeStateFromResult(result, liveState, 'sourcing');
  const financeState = nodeStateFromResult(result, liveState, 'Finance Agent');
  const complianceState = nodeStateFromResult(result, liveState, 'Compliance Agent');
  const researchState = nodeStateFromResult(result, liveState, 'Vendor Research Agent');
  const approvalState = nodeStateFromResult(result, liveState, 'approval');

  return (
    <section className="pipeline-shell" aria-label="Agent execution pipeline">
      <div className="pipeline-header">
        <div>
          <h3>Autonomous Agent Pipeline</h3>
          <p>
            {isStreaming
              ? 'Streaming live progress from coordinator & specialist agents…'
              : result
              ? 'Parallel specialist evaluation complete.'
              : 'Ready to run multi-agent discovery and evaluation.'}
          </p>
        </div>
        {logs.length > 0 && (
          <button
            type="button"
            className="review-secondary"
            aria-expanded={terminalVisible}
            onClick={() => setShowLogs((open) => !open)}
          >
            <span className="inline-flex items-center gap-1.5">
              <Terminal size={14} aria-hidden="true" />
              {terminalVisible ? 'Hide live log' : `Execution log (${logs.length})`}
            </span>
          </button>
        )}
      </div>

      <div className="pipeline-grid">
        <NodeCard
          icon={Boxes}
          title="1. Intake & Stock"
          subtitle={
            intakeState === 'done'
              ? result?.inventory?.status === 'sufficient'
                ? 'Covered by stock'
                : 'Stock checked'
              : intakeState === 'attention'
              ? 'Needs stock verify'
              : 'Coordinator'
          }
          state={intakeState}
        />

        <span className="pipeline-connector" data-active={sourcingState !== 'idle'} aria-hidden="true" />

        <NodeCard
          icon={Search}
          title="2. Supplier Search"
          subtitle={
            sourcingState === 'skipped'
              ? 'Skipped (in stock)'
              : sourcingState === 'done'
              ? `${result?.vendor_research?.quotes?.length || 0} offers matched`
              : sourcingState === 'running'
              ? 'Scanning catalogue…'
              : 'Auto-discovery'
          }
          state={sourcingState}
        />

        <span
          className="pipeline-connector"
          data-active={financeState !== 'idle' || complianceState !== 'idle'}
          aria-hidden="true"
        />

        <div className="pipeline-parallel" aria-label="Parallel specialist agents">
          <NodeCard
            icon={CircleDollarSign}
            title="Finance Agent"
            subtitle={
              result?.finance?.budget?.status
                ? result.finance.budget.status.replaceAll('_', ' ')
                : 'GST & budget'
            }
            state={financeState}
          />
          <NodeCard
            icon={ShieldCheck}
            title="Compliance Agent"
            subtitle={
              result?.compliance?.overall_status
                ? result.compliance.overall_status.replaceAll('_', ' ')
                : 'Policy & status'
            }
            state={complianceState}
          />
          <NodeCard
            icon={Store}
            title="Vendor Research"
            subtitle={
              result?.vendor_research?.lowest_cost_vendor
                ? 'Ranked & scored'
                : 'SLA & specs'
            }
            state={researchState}
          />
        </div>

        <span className="pipeline-connector" data-active={approvalState !== 'idle'} aria-hidden="true" />

        <NodeCard
          icon={
            approvalState === 'done'
              ? CheckCircle2
              : approvalState === 'attention'
              ? AlertTriangle
              : ClipboardCheck
          }
          title="4. HITL Gate"
          subtitle={
            approvalState === 'done'
              ? 'Mock PO issued'
              : approvalState === 'running'
              ? 'Awaiting decision'
              : approvalState === 'attention'
              ? 'Rejected'
              : 'Human review'
          }
          state={approvalState}
        />
      </div>

      {terminalVisible && logs.length > 0 && (
        <div className="execution-terminal" role="log" aria-live="polite" aria-label="Agent execution trace">
          {logs.map((entry, index) => (
            <div key={`${entry.time}-${index}`} className="terminal-line" data-status={entry.status}>
              <span className="terminal-time">[{entry.time}]</span>
              <span className="terminal-badge">{entry.status === 'done' ? '✓' : entry.status === 'error' ? '!' : '•'}</span>
              <span>{entry.message}</span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
