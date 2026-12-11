import { AlertTriangle, Eye, Info } from 'lucide-react';
import Badge from '../common/Badge';
import { Card, CardHeader } from '../common/Card';
import { getStatusVariant } from '../../utils/formatters';

export default function FinancialRiskAlerts({ alerts, onInspectRequest }) {
  return (
    <div className="space-y-4">
      <div className="flex items-start gap-2.5 rounded-2xl border border-[#DDD6FE] bg-[#F3F0FF]/70 px-4 py-3 text-xs text-[#1E1B4B]">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#5B21B6]" />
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
        <div className="divide-y divide-[#F1F1F7] p-4 space-y-2">
          {alerts.map((alert) => (
            <div
              key={alert.id}
              className="flex flex-col gap-3 rounded-2xl border border-[#ECEEF6] bg-[#FAF9FD] p-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <AlertTriangle
                    className={`h-4 w-4 ${
                      alert.severity === 'High'
                        ? 'text-rose-600'
                        : alert.severity === 'Medium'
                        ? 'text-amber-600'
                        : 'text-[#5B21B6]'
                    }`}
                  />
                  <span className="text-xs font-bold text-[#1E1B4B]">{alert.title}</span>
                  <Badge variant={getStatusVariant(alert.severity)}>{alert.severity} Risk</Badge>
                  <span className="font-mono text-[11px] font-semibold text-[#5B21B6]">{alert.requestId}</span>
                </div>
                <p className="text-xs text-slate-600">{alert.description}</p>
                <p className="text-[11px] text-slate-400">Department: {alert.department}</p>
              </div>

              <button
                type="button"
                onClick={() => onInspectRequest(alert.requestId)}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-[#E4E6F1] bg-white px-3 py-2 text-xs font-semibold text-[#1E1B4B] hover:bg-[#F8F7FC]"
              >
                <Eye className="h-3.5 w-3.5 text-[#4F46E5]" />
                Inspect {alert.requestId}
              </button>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
