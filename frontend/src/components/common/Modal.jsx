import { useEffect, useId, useRef } from 'react';
import { X } from 'lucide-react';

export default function Modal({ isOpen, onClose, title, subtitle, children, footer, maxWidth = 'max-w-lg' }) {
  const titleId = useId();
  const panelRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return;
    const previousFocus = document.activeElement;
    panelRef.current?.focus({ preventScroll: true });

    const handleKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => {
      window.removeEventListener('keydown', handleKey);
      if (previousFocus && typeof previousFocus.focus === 'function') {
        previousFocus.focus();
      }
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="pp-modal-backdrop fixed inset-0 z-50 flex items-center justify-center overscroll-contain bg-[#1E1B4B]/35 p-4 backdrop-blur-xs"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby={title ? titleId : undefined}
    >
      <div
        ref={panelRef}
        tabIndex={-1}
        className={`pp-modal-panel w-full ${maxWidth} overflow-hidden rounded-[22px] border border-[#E4E6F1] bg-white shadow-[0_24px_64px_rgba(30,27,75,0.2),0_4px_16px_rgba(91,33,182,0.1)] focus:outline-none`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#EEF0F7] bg-gradient-to-r from-[#F9F8FC] to-white px-6 py-4.5">
          <div className="min-w-0">
            <h3 id={titleId} className="font-display text-base font-bold text-[#1E1B4B]">{title}</h3>
            {subtitle && <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-1.5 text-slate-400 transition-colors hover:bg-[#F3F0FF] hover:text-[#1E1B4B]"
            aria-label="Close dialog"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[75vh] overflow-y-auto overscroll-contain px-6 py-5">{children}</div>

        {footer && (
          <div className="flex items-center justify-end gap-2.5 border-t border-[#EEF0F7] bg-[#F9F8FC] px-6 py-4">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
