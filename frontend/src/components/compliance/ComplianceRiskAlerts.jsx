import { AlertTriangle, ArrowUpRight, ShieldAlert } from 'lucide-react';
import Badge from '../common/Badge';
import { Card, CardHeader } from '../common/Card';

const SEVERITY_VARIANT = {
  Low: 'slate',
  Medium: 'amber',
  High: 'rose',
  Critical: 'rose',
};

export default function ComplianceRiskAlerts({ alerts = [], onInspectReview }) {
  const criticalOrHighCount = alerts.filter((a) => a.severity === 'Critical' || a.severity === 'High').length;

  return (
    <Card>
      <CardHeader
        title="Compliance Risk Alerts"
        subtitle="Active policy exceptions and verification blockers requiring human oversight"
        action={
          <Badge variant={criticalOrHighCount > 0 ? 'rose' : 'teal'} dot>
            {alerts.length} Active Alerts ({criticalOrHighCount} High/Critical)
          </Badge>
        }
      />

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {alerts.map((alert) => {
          const isSevere = alert.severity === 'Critical' || alert.severity === 'High';
          return (
            <div
              key={alert.id}
              className={`flex flex-col justify-between rounded-xl border p-4 transition-all hover:shadow-sm ${
                isSevere
                  ? 'border-[#FECDD3] bg-[#FFF8F9]'
                  : 'border-[#FDE2B8] bg-[#FFFDF8]'
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <div
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                        isSevere ? 'bg-[#FFF1F2] text-[#BE123C]' : 'bg-[#FFF7E8] text-[#B45309]'
                      }`}
                    >
                      {alert.severity === 'Critical' ? (
                        <ShieldAlert className="h-4 w-4" />
                      ) : (
                        <AlertTriangle className="h-4 w-4" />
                      )}
                    </div>
                    <div>
                      <p className="text-sm font-bold text-[#1E1B4B]">{alert.title}</p>
                      <p className="font-mono text-[11px] font-medium text-slate-500">{alert.relatedRef}</p>
                    </div>
                  </div>
                  <Badge variant={SEVERITY_VARIANT[alert.severity] || 'amber'} dot>
                    {alert.severity}
                  </Badge>
                </div>

                <p className="mt-3 text-xs leading-relaxed text-slate-600">{alert.explanation}</p>

                <div className="mt-2.5 rounded-lg border border-white/80 bg-white/80 px-3 py-2 text-xs">
                  <span className="font-semibold text-[#1E1B4B]">Corrective Action: </span>
                  <span className="text-slate-600">{alert.correctiveAction}</span>
                </div>
              </div>

              <div className="mt-3 flex items-center justify-between border-t border-slate-200/70 pt-2.5">
                <span className="font-mono text-[11px] text-slate-400">{alert.id}</span>
                <button
                  type="button"
                  onClick={() => onInspectReview?.(alert.reviewId)}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#D8E7FA] bg-white px-2.5 py-1 text-xs font-semibold text-[#5B21B6] transition-colors hover:bg-[#F3F0FF]"
                >
                  Inspect Review
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </Card>
  );
}
