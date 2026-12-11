import { Loader2 } from 'lucide-react';
import { Link } from 'react-router-dom';

const VARIANT_STYLES = {
  primary:
    'bg-gradient-to-r from-[#4F46E5] to-[#5B21B6] text-white border border-transparent shadow-[0_4px_14px_rgba(91,33,182,0.24)] hover:shadow-[0_8px_20px_rgba(91,33,182,0.32)] hover:brightness-105',
  teal:
    'bg-gradient-to-r from-[#0D9488] to-[#0F766E] text-white border border-transparent shadow-[0_4px_14px_rgba(13,148,136,0.22)] hover:shadow-[0_8px_20px_rgba(13,148,136,0.3)] hover:brightness-105',
  secondary:
    'bg-white text-[#1E1B4B] border border-[#E4E6F1] shadow-[0_1px_2px_rgba(15,23,42,0.04)] hover:border-[#C7D2FE] hover:bg-[#F8F7FC] hover:shadow-[0_4px_12px_rgba(30,27,75,0.06)]',
  ghost:
    'bg-transparent text-slate-600 border border-transparent hover:bg-[#F3F0FF] hover:text-[#1E1B4B]',
  danger:
    'bg-white text-[#BE123C] border border-rose-200 shadow-[0_1px_2px_rgba(190,18,60,0.04)] hover:bg-rose-50 hover:border-rose-300',
};

const SIZE_STYLES = {
  sm: 'px-3 py-1.5 text-xs rounded-xl gap-1.5',
  md: 'px-4 py-2 text-xs sm:text-[13px] rounded-xl gap-2',
  lg: 'px-5 py-2.5 text-sm rounded-xl gap-2',
};

export function buttonClasses({ variant = 'secondary', size = 'md', className = '' } = {}) {
  return [
    'inline-flex items-center justify-center font-semibold whitespace-nowrap select-none cursor-pointer',
    'transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-colors',
    'hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.98] motion-reduce:hover:translate-y-0 motion-reduce:active:scale-100',
    'disabled:pointer-events-none disabled:opacity-55',
    VARIANT_STYLES[variant] || VARIANT_STYLES.secondary,
    SIZE_STYLES[size] || SIZE_STYLES.md,
    className,
  ]
    .filter(Boolean)
    .join(' ');
}

export default function Button({
  children,
  variant = 'secondary',
  size = 'md',
  loading = false,
  disabled = false,
  to,
  type = 'button',
  className = '',
  ...props
}) {
  const classes = buttonClasses({ variant, size, className });

  if (to) {
    return (
      <Link to={to} className={classes} {...props}>
        {children}
      </Link>
    );
  }

  return (
    <button type={type} disabled={disabled || loading} className={classes} {...props}>
      {loading && <Loader2 className="h-3.5 w-3.5 animate-spin motion-reduce:animate-none" aria-hidden="true" />}
      {children}
    </button>
  );
}
