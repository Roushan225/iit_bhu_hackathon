import { cn } from '../../lib/utils';

const BUTTON_VARIANTS = {
  primary:
    'bg-[#2DD4BF] text-[#06070A] font-bold hover:bg-[#5EEAD4] shadow-[0_0_20px_rgba(45,212,191,0.18)]',
  secondary:
    'border border-white/[0.1] bg-[#0D0F14] text-slate-200 font-semibold hover:border-[#2DD4BF]/40 hover:text-white',
  violet:
    'border border-[#A78BFA]/35 bg-[#A78BFA]/15 text-[#A78BFA] font-semibold hover:bg-[#A78BFA]/25 hover:text-white',
  danger:
    'border border-rose-500/35 bg-rose-500/12 text-rose-300 font-semibold hover:bg-rose-500/20',
  ghost:
    'text-slate-400 hover:bg-white/[0.06] hover:text-white font-medium',
};

const BUTTON_SIZES = {
  sm: 'h-8 px-3 text-xs rounded-lg',
  md: 'h-9 px-3.5 text-xs rounded-xl',
  lg: 'h-10 px-4.5 text-xs rounded-xl',
  icon: 'h-8 w-8 rounded-lg',
};

export function Button({
  children,
  variant = 'secondary',
  size = 'md',
  className = '',
  type = 'button',
  ...props
}) {
  return (
    <button
      type={type}
      className={cn(
        'inline-flex items-center justify-center gap-1.5 transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2DD4BF] disabled:cursor-not-allowed disabled:opacity-50 active:scale-[0.98]',
        BUTTON_VARIANTS[variant] || BUTTON_VARIANTS.secondary,
        BUTTON_SIZES[size] || BUTTON_SIZES.md,
        className
      )}
      {...props}
    >
      {children}
    </button>
  );
}

export function Skeleton({ className = '' }) {
  return (
    <div
      aria-hidden="true"
      className={cn('animate-pulse rounded-lg bg-white/[0.06]', className)}
    />
  );
}

export function TabsList({ children, className = '', ...props }) {
  return (
    <div
      role="tablist"
      className={cn(
        'inline-flex flex-wrap items-center gap-1 rounded-xl border border-white/[0.09] bg-[#0D0F14] p-1',
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}

export function TabsTrigger({ active, children, className = '', ...props }) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      className={cn(
        'inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all focus-visible:outline-2 focus-visible:outline-[#2DD4BF]',
        active
          ? 'bg-[#2DD4BF]/15 text-[#2DD4BF] shadow-[inset_0_0_0_1px_rgba(45,212,191,0.3)]'
          : 'text-slate-400 hover:bg-white/[0.04] hover:text-white',
        className
      )}
      {...props}
    >
      {children}
    </button>
  );
}
