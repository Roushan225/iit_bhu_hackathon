import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatCurrency, formatINR } from '../../utils/formatters';

function DarkTooltip({ active, payload, label, currency = 'INR', formatter }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-white/[0.12] bg-[#0B0D12]/95 px-3 py-2 text-xs shadow-[0_12px_32px_rgba(0,0,0,0.75)] backdrop-blur-md">
      {label && <p className="mb-1 font-mono text-[10px] font-bold uppercase tracking-wider text-slate-400">{label}</p>}
      <div className="space-y-0.5">
        {payload.map((entry) => (
          <div key={entry.name || entry.dataKey} className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5 text-slate-300">
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: entry.color || '#2DD4BF' }} />
              {entry.name}
            </span>
            <span className="font-mono font-bold text-white tabular-nums">
              {formatter ? formatter(entry.value) : formatCurrency(entry.value, true, currency)}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function SpendTrendChart({ data, currency = 'INR' }) {
  return (
    <div className="h-[210px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id="tealSpendGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#2DD4BF" stopOpacity={0.32} />
              <stop offset="95%" stopColor="#2DD4BF" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke="rgba(255,255,255,0.05)" strokeDasharray="3 3" vertical={false} />
          <XAxis
            dataKey="label"
            stroke="#64748b"
            tick={{ fill: '#64748b', fontSize: 10, fontFamily: 'JetBrains Mono' }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            stroke="#64748b"
            tick={{ fill: '#64748b', fontSize: 10, fontFamily: 'JetBrains Mono' }}
            axisLine={false}
            tickLine={false}
            width={62}
            tickFormatter={(v) => (currency === 'INR' ? formatINR(v, true) : formatCurrency(v, true, currency))}
          />
          <Tooltip content={<DarkTooltip currency={currency} />} />
          <Area
            type="monotone"
            dataKey="cumulative"
            name="Cumulative Spend"
            stroke="#2DD4BF"
            strokeWidth={2.2}
            fill="url(#tealSpendGradient)"
            activeDot={{ r: 4.5, fill: '#2DD4BF', stroke: '#06070A', strokeWidth: 2 }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

const BAR_COLORS = ['#2DD4BF', '#A78BFA', '#38BDF8', '#34D399', '#FBBF24', '#FB7185'];

export function CategorySpendBarChart({ data, currency = 'INR' }) {
  return (
    <div className="h-[220px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
          <CartesianGrid stroke="rgba(255,255,255,0.05)" strokeDasharray="3 3" vertical={false} />
          <XAxis
            dataKey="category"
            stroke="#64748b"
            tick={{ fill: '#94a3b8', fontSize: 10 }}
            axisLine={false}
            tickLine={false}
            interval={0}
            tickFormatter={(v) => (String(v).length > 14 ? `${String(v).slice(0, 12)}…` : v)}
          />
          <YAxis
            stroke="#64748b"
            tick={{ fill: '#64748b', fontSize: 10, fontFamily: 'JetBrains Mono' }}
            axisLine={false}
            tickLine={false}
            width={62}
            tickFormatter={(v) => formatCurrency(v, true, currency)}
          />
          <Tooltip content={<DarkTooltip currency={currency} />} />
          <Bar dataKey="total" name="Estimated Spend" radius={[6, 6, 0, 0]} maxBarSize={44}>
            {data.map((_, idx) => (
              <Cell key={idx} fill={BAR_COLORS[idx % BAR_COLORS.length]} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function WorkflowStatusBarChart({ data }) {
  return (
    <div className="h-[220px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 4, right: 20, left: 8, bottom: 0 }}>
          <CartesianGrid stroke="rgba(255,255,255,0.05)" strokeDasharray="3 3" horizontal={false} />
          <XAxis
            type="number"
            allowDecimals={false}
            stroke="#64748b"
            tick={{ fill: '#64748b', fontSize: 10, fontFamily: 'JetBrains Mono' }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            type="category"
            dataKey="label"
            width={135}
            stroke="#64748b"
            tick={{ fill: '#cbd5e1', fontSize: 10 }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip content={<DarkTooltip formatter={(v) => `${v} run(s)`} />} />
          <Bar dataKey="count" name="Workflow Runs" radius={[0, 6, 6, 0]} maxBarSize={22}>
            {data.map((entry, idx) => (
              <Cell key={entry.status || idx} fill={entry.color || BAR_COLORS[idx % BAR_COLORS.length]} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
