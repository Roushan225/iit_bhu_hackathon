export function Card({ children, className = '', hover = false }) {
  return (
    <div
      className={`rounded-2xl border border-[#E5EAE7] bg-white shadow-[0_1px_2px_rgba(21,34,29,0.03),0_2px_6px_rgba(21,34,29,0.02)] ${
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
      className={`flex flex-col gap-2 border-b border-[#ECF0ED] px-6 py-4.5 sm:flex-row sm:items-center sm:justify-between ${className}`}
    >
      <div className="min-w-0">
        <h2 className="font-display text-[15px] font-bold tracking-tight text-[#16231E]">{title}</h2>
        {subtitle && <p className="mt-0.5 text-xs text-[#5E6D67]">{subtitle}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

export function StatCard({ title, value, change, trend = 'up', icon: Icon, subtitle, accent = 'sky' }) {
  const accentMap = {
    sky: 'bg-[#EAF3EF] text-[#175240] border border-[#CFE3DA]',
    teal: 'bg-[#E6F4EE] text-[#175240] border border-[#C6E2D5]',
    navy: 'bg-[#F1F5F3] text-[#16231E] border border-[#DCE3DF]',
    amber: 'bg-[#FEF7E8] text-[#B45309] border border-[#FDE2B8]',
    rose: 'bg-[#FFF1F2] text-[#BE123C] border border-[#FECDD3]',
  };

  const trendClass =
    trend === 'up'
      ? 'text-[#175240] bg-[#EAF3EF]'
      : trend === 'down'
      ? 'text-[#BE123C] bg-[#FFF1F2]'
      : 'text-[#16231E] bg-[#F1F5F3]';

  return (
    <Card hover className="group p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#66756F]">{title}</p>
          <p className="font-display mt-2.5 text-[28px] font-bold leading-none tracking-tight text-[#16231E] tabular-nums">
            {value}
          </p>
        </div>
        {Icon && (
          <div
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-transform duration-200 ease-out group-hover:scale-105 motion-reduce:transition-none motion-reduce:group-hover:scale-100 ${
              accentMap[accent] || accentMap.sky
            }`}
          >
            <Icon className="h-4 w-4" aria-hidden="true" />
          </div>
        )}
      </div>
      {(change || subtitle) && (
        <div className="mt-3 flex items-center gap-2 text-xs">
          {change && <span className={`rounded-full px-2.5 py-0.5 font-semibold ${trendClass}`}>{change}</span>}
          {subtitle && <span className="truncate text-[#66756F]">{subtitle}</span>}
        </div>
      )}
    </Card>
  );
}
