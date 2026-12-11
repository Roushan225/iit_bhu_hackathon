export function Card({ children, className = '', hover = false }) {
  return (
    <div
      className={`rounded-[18px] border border-[#E6E8F2] bg-white shadow-[0_2px_12px_rgba(30,27,75,0.035),0_1px_2px_rgba(15,23,42,0.02)] ${
        hover ? 'pp-card-interactive' : ''
      } ${className}`}
    >
      {children}
    </div>
  );
}

export function CardHeader({ title, subtitle, action, className = '' }) {
  return (
    <div
      className={`flex flex-col gap-2 border-b border-[#EEF0F7] px-6 py-4.5 sm:flex-row sm:items-center sm:justify-between ${className}`}
    >
      <div className="min-w-0">
        <h2 className="font-display text-[15px] font-bold tracking-tight text-[#1E1B4B]">{title}</h2>
        {subtitle && <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

export function StatCard({ title, value, change, trend = 'up', icon: Icon, subtitle, accent = 'sky' }) {
  const accentMap = {
    sky: 'bg-[#F3F0FF] text-[#5B21B6] border border-[#DDD6FE]',
    teal: 'bg-[#E6F8F5] text-[#0D9488] border border-[#BDECE4]',
    navy: 'bg-[#EEF2FF] text-[#1E1B4B] border border-[#C7D2FE]',
    amber: 'bg-[#FFF7E8] text-[#D97706] border border-[#FDE2B8]',
  };

  const trendClass =
    trend === 'up'
      ? 'text-[#0F766E] bg-[#E6F8F5]'
      : trend === 'down'
      ? 'text-[#BE123C] bg-[#FFF1F2]'
      : 'text-[#4F46E5] bg-[#EEF2FF]';

  return (
    <Card hover className="group p-5.5">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-xs font-semibold tracking-wide text-slate-500">{title}</p>
          <p className="font-display mt-2 text-[28px] font-extrabold leading-none tracking-tight text-[#1E1B4B] tabular-nums">
            {value}
          </p>
        </div>
        {Icon && (
          <div
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-transform duration-200 ease-out group-hover:scale-105 motion-reduce:transition-none motion-reduce:group-hover:scale-100 ${
              accentMap[accent] || accentMap.sky
            }`}
          >
            <Icon className="h-5 w-5" aria-hidden="true" />
          </div>
        )}
      </div>
      {(change || subtitle) && (
        <div className="mt-3.5 flex items-center gap-2 text-xs">
          {change && <span className={`rounded-full px-2.5 py-0.5 font-semibold ${trendClass}`}>{change}</span>}
          {subtitle && <span className="truncate text-slate-500">{subtitle}</span>}
        </div>
      )}
    </Card>
  );
}
