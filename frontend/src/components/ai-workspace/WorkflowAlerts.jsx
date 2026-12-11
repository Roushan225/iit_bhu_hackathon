import { useState } from 'react';
import { AlertTriangle, CheckCircle2, Eye, Info, RefreshCw } from 'lucide-react';
import Badge from '../common/Badge';
import { Card, CardHeader } from '../common/Card';
import Modal from '../common/Modal';
import { getStatusVariant } from '../../utils/formatters';

export default function WorkflowAlerts({ alerts, onRetryAlert }) {
  const [retryingId, setRetryingId] = useState(null);
  const [selectedAlert, setSelectedAlert] = useState(null);

  const handleRetry = (alert) => {
    setRetryingId(alert.id);
    setTimeout(() => {
      onRetryAlert(alert.id);
      setRetryingId(null);
    }, 650);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-start gap-2.5 rounded-2xl border border-[#CEE2D8] bg-[#EAF3EF]/70 px-4 py-3 text-xs text-[#16231E]">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#175240]" />
        <span>
          <strong>Vendor &amp; Workflow Recovery Demonstration:</strong> Alerts below demonstrate how ProcurePilot
          surfaces failures and recovery paths. Clicking Retry simulates recovery locally without external API calls.
        </span>
      </div>

      <Card>
        <CardHeader
          title="Workflow Alerts &amp; Failure Recovery"
          subtitle="Detected procurement exceptions, severity levels, and simulated recovery actions"
        />
        <div className="divide-y divide-[#EEF2EF] p-4 space-y-2">
          {alerts.map((alert) => {
            const isRetrying = retryingId === alert.id;
            const isResolved = alert.status === 'Resolved';

            return (
              <div
                key={alert.id}
                className="flex flex-col gap-4 rounded-2xl border border-[#E7ECE9] bg-[#F8FAF9] p-4 lg:flex-row lg:items-center lg:justify-between"
              >
                <div className="space-y-1.5 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-bold text-[#175240]">{alert.id}</span>
                    <h4 className="text-xs font-bold text-[#16231E]">{alert.title}</h4>
                    <Badge variant={alert.severity === 'High' ? 'rose' : alert.severity === 'Medium' ? 'amber' : 'sky'}>
                      {alert.severity} Severity
                    </Badge>
                    <Badge variant={getStatusVariant(alert.status)} dot>
                      {alert.status}
                    </Badge>
                    <span className="font-mono text-[11px] text-slate-400">{alert.affectedWorkflow}</span>
                  </div>

                  <p className="text-xs text-slate-600">{alert.description}</p>
                  <p className="text-[11px] text-[#134234]">
                    <strong>Suggested Recovery:</strong> {alert.suggestedRecoveryAction}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setSelectedAlert(alert)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#DCE3DF] bg-white px-3 py-2 text-xs font-semibold text-[#16231E] hover:bg-[#F5F8F6]"
                  >
                    <Eye className="h-3.5 w-3.5 text-[#1B5E4A]" />
                    View Details
                  </button>

                  {!isResolved ? (
                    <button
                      type="button"
                      disabled={isRetrying}
                      onClick={() => handleRetry(alert)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#1B5E4A] to-[#217A5E] px-3.5 py-2 text-xs font-semibold text-white transition hover:brightness-105 disabled:opacity-60"
                    >
                      <RefreshCw className={`h-3.5 w-3.5 ${isRetrying ? 'animate-spin' : ''}`} />
                      {isRetrying ? 'Simulating Retry...' : 'Retry (Simulated)'}
                    </button>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-xl bg-[#EAF3EF] px-3 py-2 text-xs font-semibold text-[#134234]">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Recovered
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </Card>

      <Modal
        isOpen={Boolean(selectedAlert)}
        onClose={() => setSelectedAlert(null)}
        title={selectedAlert ? `${selectedAlert.id} — ${selectedAlert.title}` : ''}
        subtitle={selectedAlert ? `Affected Workflow: ${selectedAlert.affectedWorkflow}` : ''}
      >
        {selectedAlert && (
          <div className="space-y-4 text-xs">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-amber-600" />
              <Badge variant={selectedAlert.severity === 'High' ? 'rose' : 'amber'}>
                {selectedAlert.severity} Severity
              </Badge>
              <Badge variant={getStatusVariant(selectedAlert.status)}>{selectedAlert.status}</Badge>
            </div>
            <div className="rounded-2xl border border-[#E7ECE9] bg-[#F8FAF9] p-4">
              <p className="font-bold text-[#16231E]">Issue Description</p>
              <p className="mt-1 leading-relaxed text-slate-600">{selectedAlert.description}</p>
            </div>
            <div className="rounded-2xl border border-[#C5E2D4] bg-[#EAF3EF]/60 p-4">
              <p className="font-bold text-[#134234]">Suggested Recovery Action</p>
              <p className="mt-1 leading-relaxed text-slate-700">{selectedAlert.suggestedRecoveryAction}</p>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
