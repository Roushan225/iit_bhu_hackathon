import { Loader2 } from 'lucide-react';
import { Link } from 'react-router-dom';

const VARIANT_STYLES = {
  primary:
    'bg-[#175240] text-white border border-[#144738] shadow-[0_2px_8px_rgba(23,82,64,0.18)] hover:bg-[#124133] hover:shadow-[0_6px_16px_rgba(23,82,64,0.24)]',
  teal:
    'bg-[#1B5E4A] text-white border border-[#164D3C] shadow-[0_2px_8px_rgba(27,94,74,0.18)] hover:bg-[#144738] hover:shadow-[0_6px_16px_rgba(27,94,74,0.24)]',
  secondary:
    'bg-white text-[#16231E] border border-[#DCE3DF] shadow-[0_1px_2px_rgba(21,34,29,0.04)] hover:border-[#BFD3C9] hover:bg-[#F5F8F6] hover:shadow-[0_4px_12px_rgba(21,34,29,0.06)]',
  ghost:
    'bg-transparent text-[#52635D] border border-transparent hover:bg-[#EAF3EF] hover:text-[#175240]',
  danger:
    'bg-white text-[#BE123C] border border-rose-200 shadow-[0_1px_2px_rgba(190,18,60,0.04)] hover:bg-rose-50 hover:border-rose-300',
};

const SIZE_STYLES = {
  sm: 'px-3 py-1.5 text-xs rounded-lg gap-1.5',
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
