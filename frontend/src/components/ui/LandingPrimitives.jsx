import { useRef } from 'react';
import { Link } from 'react-router-dom';

export function UiBadge({ children, variant = 'teal', className = '' }) {
  const styles = {
    teal: 'border-teal-600/20 bg-teal-50 text-teal-800',
    indigo: 'border-indigo-500/20 bg-indigo-50 text-indigo-700',
    amber: 'border-amber-500/25 bg-amber-50 text-amber-800',
    slate: 'border-slate-200 bg-slate-100 text-slate-700',
    emerald: 'border-emerald-600/20 bg-emerald-50 text-emerald-800',
  };
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-semibold tracking-wide ${styles[variant] || styles.slate} ${className}`}
    >
      {children}
    </span>
  );
}

export function UiButton({
  children,
  to,
  href,
  variant = 'primary',
  size = 'md',
  className = '',
  ...props
}) {
  const variants = {
    primary:
      'bg-[#175240] text-white font-semibold shadow-[0_8px_22px_rgba(23,82,64,0.22)] hover:bg-[#124133]',
    secondary:
      'border border-[#D4DFD9] bg-white text-[#16231E] font-medium shadow-xs hover:border-[#B6C9BF] hover:bg-[#F3F7F5]',
    ghost:
      'text-slate-600 hover:text-[#16231E] hover:bg-slate-100/80',
  };
  const sizes = {
    sm: 'min-h-[38px] px-3.5 py-2 text-xs',
    md: 'min-h-[44px] px-5 py-2.5 text-sm',
    lg: 'min-h-[48px] px-6 py-3 text-sm sm:text-base',
  };
  const base =
    `inline-flex items-center justify-center gap-2 rounded-xl transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#175240] cursor-pointer ${variants[variant] || variants.primary} ${sizes[size] || sizes.md} ${className}`;

  if (to) {
    return (
      <Link to={to} className={base} {...props}>
        {children}
      </Link>
    );
  }
  if (href) {
    return (
      <a href={href} className={base} {...props}>
        {children}
      </a>
    );
  }
  return (
    <button type="button" className={base} {...props}>
      {children}
    </button>
  );
}

export function UiCard({ children, className = '', ...props }) {
  return (
    <div
      className={`rounded-2xl border border-[#E2EAE6] bg-white shadow-[0_6px_24px_rgba(21,34,29,0.045)] ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}

export function UiTabs({ label, tabs, activeId, onChange, className = '' }) {
  const tabRefs = useRef([]);

  const handleKeyDown = (event, idx) => {
    let nextIdx = null;
    if (event.key === 'ArrowRight') nextIdx = (idx + 1) % tabs.length;
    else if (event.key === 'ArrowLeft') nextIdx = (idx - 1 + tabs.length) % tabs.length;
    else if (event.key === 'Home') nextIdx = 0;
    else if (event.key === 'End') nextIdx = tabs.length - 1;

    if (nextIdx !== null) {
      event.preventDefault();
      onChange(tabs[nextIdx].id);
      tabRefs.current[nextIdx]?.focus();
    }
  };

  return (
    <div
      role="tablist"
      aria-label={label}
      className={`inline-flex flex-wrap items-center gap-1 rounded-xl border border-[#E2EAE6] bg-[#F3F6F4] p-1 ${className}`}
    >
      {tabs.map((tab, idx) => {
        const selected = tab.id === activeId;
        return (
          <button
            key={tab.id}
            ref={(el) => {
              tabRefs.current[idx] = el;
            }}
            id={`tab-${tab.id}`}
            role="tab"
            type="button"
            aria-selected={selected}
            aria-controls={`panel-${tab.id}`}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(tab.id)}
            onKeyDown={(e) => handleKeyDown(e, idx)}
            className={`min-h-[34px] rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
              selected
                ? 'bg-white text-[#175240] border border-[#CBE0D6] shadow-xs'
                : 'border border-transparent text-slate-600 hover:text-[#16231E]'
            }`}
          >
            {tab.label}
          </button>
        );
      })}
    </div>
  );
}
