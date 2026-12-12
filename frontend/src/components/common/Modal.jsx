import { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

export default function Modal({ isOpen, onClose, title, subtitle, children, footer, maxWidth = 'max-w-lg', constrained = false, lockScroll = false }) {
  const titleId = useId();
  const panelRef = useRef(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!isOpen) return;
    const previousFocus = document.activeElement;
    panelRef.current?.focus({ preventScroll: true });

    const handleKey = (e) => {
      if (e.key === 'Escape') onCloseRef.current?.();
    };
    window.addEventListener('keydown', handleKey);
    return () => {
      window.removeEventListener('keydown', handleKey);
      if (previousFocus && typeof previousFocus.focus === 'function') {
        previousFocus.focus({ preventScroll: true });
      }
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || !lockScroll) return;
    const root = document.documentElement;
    const body = document.body;
    const scrollbarWidth = window.innerWidth - root.clientWidth;
    const previousHtmlOverflow = root.style.overflow;
    const previousBodyOverflow = body.style.overflow;
    const previousBodyPaddingRight = body.style.paddingRight;

    root.style.overflow = 'hidden';
    body.style.overflow = 'hidden';
    if (scrollbarWidth > 0) {
      const computedPaddingRight = parseFloat(window.getComputedStyle(body).paddingRight) || 0;
      body.style.paddingRight = `${computedPaddingRight + scrollbarWidth}px`;
    }

    return () => {
      root.style.overflow = previousHtmlOverflow;
      body.style.overflow = previousBodyOverflow;
      body.style.paddingRight = previousBodyPaddingRight;
    };
  }, [isOpen, lockScroll]);

  if (!isOpen) return null;

  const modalContent = (
    <div
      className={`pp-modal-backdrop fixed inset-0 z-[100] flex items-center justify-center overscroll-contain bg-[#15221D]/35 backdrop-blur-xs ${constrained ? 'overflow-hidden p-2 sm:p-4' : 'overflow-y-auto p-4'}`}
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby={title ? titleId : undefined}
    >
      <div
        ref={panelRef}
        tabIndex={-1}
        className={`pp-modal-panel w-full ${maxWidth} overflow-hidden border border-[#DCE3DF] bg-white shadow-[0_24px_64px_rgba(21,34,29,0.2),0_4px_16px_rgba(23,82,64,0.1)] focus:outline-none ${constrained ? 'flex max-h-[calc(100dvh-1rem)] min-h-0 flex-col rounded-2xl sm:max-h-[calc(100dvh-2rem)] sm:rounded-[22px]' : 'rounded-[22px]'}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className={`flex shrink-0 items-start justify-between gap-4 border-b border-[#E5EAE7] bg-gradient-to-r from-[#F7FAF8] to-white px-6 py-4.5 ${constrained ? 'max-sm:px-4 max-sm:py-3' : ''}`}>
          <div className="min-w-0">
            <h3 id={titleId} className="font-display text-base font-bold text-[#16231E]">{title}</h3>
            {subtitle && <p className="mt-0.5 text-xs text-[#5E6D67]">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="shrink-0 rounded-xl p-1.5 text-slate-400 transition-colors hover:bg-[#EAF3EF] hover:text-[#175240]"
            aria-label="Close dialog"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className={`overscroll-contain px-6 py-5 ${constrained ? 'min-h-0 flex-1 overflow-y-auto max-sm:px-4 max-sm:py-4' : 'max-h-[75vh] overflow-y-auto'}`}>{children}</div>

        {footer && (
          <div className={`flex shrink-0 flex-wrap items-center justify-end gap-2.5 border-t border-[#E5EAE7] bg-[#F7FAF8] px-6 py-4 ${constrained ? 'max-sm:px-4 max-sm:pt-3 max-sm:pb-[max(0.75rem,env(safe-area-inset-bottom))]' : 'sticky bottom-0'}`}>
            {footer}
          </div>
        )}
      </div>
    </div>
  );

  if (typeof document !== 'undefined') {
    return createPortal(modalContent, document.body);
  }

  return modalContent;
}
