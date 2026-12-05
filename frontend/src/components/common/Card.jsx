export function Card({ children, className = '', hover = false }) {
  return (
    <div
      className={`rounded-[18px] border border-[#E2ECF7] bg-white shadow-[0_6px_28px_rgba(19,41,75,0.04)] ${
        hover ? 'transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_12px_32px_rgba(59,130,246,0.08)]' : ''
      } ${className}`}
    >
      {children}
    </div>
  );
}

export function CardHeader({ title, subtitle, action, className = '' }) {
  return (
    <div
      className={`flex flex-col gap-2 border-b border-[#EDF3FA] px-6 py-4.5 sm:flex-row sm:items-center sm:justify-between ${className}`}
    >
      <div>
        <h2 className="font-display text-[15px] font-bold tracking-tight text-[#13294B]">{title}</h2>
        {subtitle && <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

export function StatCard({ title, value, change, trend = 'up', icon: Icon, subtitle, accent = 'sky' }) {
  const accentMap = {
    sky: 'bg-gradient-to-br from-[#EBF4FF] to-[#DCEBFF] text-[#2563EB] border border-[#CFE2FA]',
    teal: 'bg-gradient-to-br from-[#E6F8F5] to-[#D1F4EE] text-[#0D9488] border border-[#BDECE4]',
    navy: 'bg-gradient-to-br from-[#EDF2F9] to-[#E2EAF5] text-[#13294B] border border-[#D4DFEE]',
    amber: 'bg-gradient-to-br from-[#FFF7E8] to-[#FFEFD1] text-[#D97706] border border-[#FDE2B8]',
  };

  const trendClass =
    trend === 'up'
      ? 'text-[#0F766E] bg-[#E6F8F5]'
      : trend === 'down'
      ? 'text-[#BE123C] bg-[#FFF1F2]'
      : 'text-[#2563EB] bg-[#EBF4FF]';

  return (
    <Card hover className="p-6">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-xs font-semibold tracking-wide text-slate-500">{title}</p>
          <p className="font-display mt-2.5 text-[26px] font-bold leading-none tracking-tight text-[#13294B] tabular-nums">
            {value}
          </p>
        </div>
        {Icon && (
          <div
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${
              accentMap[accent] || accentMap.sky
            }`}
          >
            <Icon className="h-5 w-5" />
          </div>
        )}
      </div>
      {(change || subtitle) && (
        <div className="mt-4 flex items-center gap-2 text-xs">
          {change && <span className={`rounded-full px-2.5 py-0.5 font-semibold ${trendClass}`}>{change}</span>}
          {subtitle && <span className="truncate text-slate-500">{subtitle}</span>}
        </div>
      )}
    </Card>
  );
}
