import { AlertTriangle, Eye, Info } from 'lucide-react';
import Badge from '../common/Badge';
import { Card, CardHeader } from '../common/Card';
import { getStatusVariant } from '../../utils/formatters';

export default function FinancialRiskAlerts({ alerts, onInspectRequest }) {
  return (
    <div className="space-y-4">
      <div className="flex items-start gap-2.5 rounded-2xl border border-[#CEE2D8] bg-[#EAF3EF]/70 px-4 py-3 text-xs text-[#16231E]">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#175240]" />
        <span>
          <strong>Demonstration Financial Risk Alerts:</strong> Sample exception scenarios showing budget overruns,
          quote price jumps, elevated freight costs, and pending validations.
        </span>
      </div>

      <Card>
        <CardHeader
          title="Financial Risk &amp; Budget Alerts"
          subtitle={`${alerts.length} active demonstration financial risk item(s)`}
        />
        <div className="divide-y divide-[#EEF2EF] p-4 space-y-2">
          {alerts.map((alert) => (
            <div
              key={alert.id}
              className="flex flex-col gap-3 rounded-2xl border border-[#E7ECE9] bg-[#F8FAF9] p-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <AlertTriangle
                    className={`h-4 w-4 ${
                      alert.severity === 'High'
                        ? 'text-rose-600'
                        : alert.severity === 'Medium'
                        ? 'text-amber-600'
                        : 'text-[#175240]'
                    }`}
                  />
                  <span className="text-xs font-bold text-[#16231E]">{alert.title}</span>
                  <Badge variant={getStatusVariant(alert.severity)}>{alert.severity} Risk</Badge>
                  <span className="font-mono text-[11px] font-semibold text-[#175240]">{alert.requestId}</span>
                </div>
                <p className="text-xs text-slate-600">{alert.description}</p>
                <p className="text-[11px] text-slate-400">Department: {alert.department}</p>
              </div>

              <button
                type="button"
                onClick={() => onInspectRequest(alert.requestId)}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-[#DCE3DF] bg-white px-3 py-2 text-xs font-semibold text-[#16231E] hover:bg-[#F5F8F6]"
              >
                <Eye className="h-3.5 w-3.5 text-[#1B5E4A]" />
                Inspect {alert.requestId}
              </button>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
