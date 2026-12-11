const VARIANT_CLASSES = {
  sky: 'bg-sky-400/10 text-sky-400 border-sky-400/25',
  teal: 'bg-[#2DD4BF]/10 text-[#2DD4BF] border-[#2DD4BF]/25',
  navy: 'bg-[#A78BFA]/10 text-[#A78BFA] border-[#A78BFA]/25',
  violet: 'bg-[#A78BFA]/10 text-[#A78BFA] border-[#A78BFA]/25',
  emerald: 'bg-emerald-400/10 text-emerald-400 border-emerald-400/25',
  amber: 'bg-amber-400/10 text-amber-400 border-amber-400/25',
  rose: 'bg-rose-500/10 text-rose-400 border-rose-500/25',
  slate: 'bg-white/[0.05] text-slate-300 border-white/[0.1]',
};

const DOT_CLASSES = {
  sky: 'bg-sky-400',
  teal: 'bg-[#2DD4BF]',
  navy: 'bg-[#A78BFA]',
  violet: 'bg-[#A78BFA]',
  emerald: 'bg-emerald-400',
  amber: 'bg-amber-400',
  rose: 'bg-rose-400',
  slate: 'bg-slate-400',
};

export default function Badge({ children, variant = 'slate', dot = false, className = '' }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 font-mono text-[10px] font-semibold tracking-wide whitespace-nowrap transition-colors ${
        VARIANT_CLASSES[variant] || VARIANT_CLASSES.slate
      } ${className}`}
    >
      {dot && <span className={`h-1.5 w-1.5 rounded-full ${DOT_CLASSES[variant] || DOT_CLASSES.slate}`} />}
      {children}
    </span>
  );
}
