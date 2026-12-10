export function Card({ children, className = '', hover = false, glow = false }) {
  return (
    <div
      className={`rounded-2xl border ${
        glow
          ? 'showcase-card'
          : 'border-white/[0.08] bg-[#0D0F14] shadow-[inset_0_1px_0_rgba(255,255,255,0.03)]'
      } ${
        hover ? 'transition-all duration-200 hover:border-[#2DD4BF]/35 hover:bg-[#101319]' : ''
      } ${className}`}
    >
      {children}
    </div>
  );
}

export function CardHeader({ title, subtitle, microLabel, action, className = '' }) {
  return (
    <div
      className={`flex flex-col gap-2 border-b border-white/[0.07] px-5 py-4 sm:flex-row sm:items-center sm:justify-between ${className}`}
    >
      <div>
        {microLabel && (
          <p className="micro-label mb-1 flex items-center gap-1.5 text-[#2DD4BF]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#2DD4BF]" />
            {microLabel}
          </p>
        )}
        <h2 className="font-display text-sm font-bold tracking-tight text-white">{title}</h2>
        {subtitle && <p className="mt-0.5 text-xs text-slate-400">{subtitle}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

export function StatCard({ title, value, change, trend = 'up', icon: Icon, subtitle, accent = 'teal', progress = null }) {
  const accentMap = {
    teal: {
      iconWrap: 'border-[#2DD4BF]/25 bg-[#2DD4BF]/10 text-[#2DD4BF]',
      border: 'hover:border-[#2DD4BF]/40',
      bar: 'bg-[#2DD4BF]',
      dot: 'bg-[#2DD4BF]',
      value: 'text-white',
    },
    violet: {
      iconWrap: 'border-[#A78BFA]/25 bg-[#A78BFA]/10 text-[#A78BFA]',
      border: 'hover:border-[#A78BFA]/40',
      bar: 'bg-[#A78BFA]',
      dot: 'bg-[#A78BFA]',
      value: 'text-white',
    },
    sky: {
      iconWrap: 'border-sky-400/25 bg-sky-400/10 text-sky-400',
      border: 'hover:border-sky-400/40',
      bar: 'bg-sky-400',
      dot: 'bg-sky-400',
      value: 'text-white',
    },
    navy: {
      iconWrap: 'border-emerald-400/25 bg-emerald-400/10 text-emerald-400',
      border: 'hover:border-emerald-400/40',
      bar: 'bg-emerald-400',
      dot: 'bg-emerald-400',
      value: 'text-white',
    },
    amber: {
      iconWrap: 'border-amber-400/25 bg-amber-400/10 text-amber-400',
      border: 'hover:border-amber-400/40',
      bar: 'bg-amber-400',
      dot: 'bg-amber-400',
      value: 'text-white',
    },
    rose: {
      iconWrap: 'border-rose-400/25 bg-rose-400/10 text-rose-400',
      border: 'hover:border-rose-400/40',
      bar: 'bg-rose-400',
      dot: 'bg-rose-400',
      value: 'text-white',
    },
  };

  const theme = accentMap[accent] || accentMap.teal;

  const trendClass =
    trend === 'up'
      ? 'text-[#2DD4BF] bg-[#2DD4BF]/10 border border-[#2DD4BF]/25'
      : trend === 'down'
      ? 'text-rose-400 bg-rose-500/10 border border-rose-500/25'
      : 'text-[#A78BFA] bg-[#A78BFA]/10 border border-[#A78BFA]/25';

  return (
    <div
      className={`group rounded-2xl border border-white/[0.08] bg-[#0D0F14] p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.03)] transition-all duration-200 ${theme.border}`}
    >
      <div className="flex items-center justify-between gap-3">
        <p className="micro-label text-slate-400">{title}</p>
        {Icon && (
          <div className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border ${theme.iconWrap}`}>
            <Icon className="h-3.5 w-3.5" />
          </div>
        )}
      </div>
      <div className="mt-3 flex flex-wrap items-baseline gap-2.5">
        <span className={`font-display text-3xl font-bold leading-none tracking-tight tabular-nums ${theme.value}`}>
          {value}
        </span>
        {change && (
          <span className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold ${trendClass}`}>{change}</span>
        )}
      </div>
      {subtitle && <p className="mt-2 truncate text-[11px] text-slate-400">{subtitle}</p>}
      {progress !== null && (
        <div className="mt-3.5 h-1 w-full overflow-hidden rounded-full bg-white/[0.06]">
          <div
            className={`h-full rounded-full transition-all duration-500 ${theme.bar}`}
            style={{ width: `${Math.max(4, Math.min(100, progress))}%` }}
          />
        </div>
      )}
    </div>
  );
}
