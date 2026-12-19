import React, { useLayoutEffect, useRef } from 'react';
import { X } from 'lucide-react';

const openDialogs: HTMLElement[] = [];
const focusable = 'button, input, textarea, select, a[href], [tabindex], [contenteditable="true"]';

interface ModalProps {
  isOpen: boolean;
  busy?: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  headerContent?: React.ReactNode;
  compactHeight?: boolean;
  maxWidth?: 'sm' | 'md' | 'lg' | 'xl' | '2xl' | '3xl' | '4xl' | '640' | 'wide';
}

export const Modal: React.FC<ModalProps> = ({
  isOpen,
  busy = false,
  onClose,
  title,
  children,
  footer,
  headerContent,
  compactHeight = false,
  maxWidth = 'lg',
}) => {
  const panel = useRef<HTMLDivElement>(null);
  const latest = useRef({ onClose, busy });
  latest.current = { onClose, busy };

  useLayoutEffect(() => {
    const dialog: HTMLDivElement | null = panel.current;
    if (!isOpen || !dialog) return;
    const opener = document.activeElement;
    openDialogs.push(dialog);
    const isTop = () => openDialogs.at(-1) === dialog;
    const candidates = () => Array.from(dialog.querySelectorAll<HTMLElement>(focusable)).filter((element) =>
      element.tabIndex >= 0 && !element.matches(':disabled') && !element.closest('[inert]') &&
      element.getClientRects().length > 0 && getComputedStyle(element).visibility !== 'hidden');
    const first = () => candidates()[0] || dialog;
    (dialog.querySelector<HTMLElement>('[data-initial-focus]') || first()).focus();
    const contain = (event: FocusEvent) => {
      if (isTop() && event.target instanceof Node && !dialog.contains(event.target)) first().focus();
    };
    const navigate = (event: KeyboardEvent) => {
      if (!isTop()) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopImmediatePropagation();
        if (!latest.current.busy) latest.current.onClose();
      } else if (event.key === 'Tab') {
        const items = candidates();
        const end = items.at(-1);
        const start = items[0];
        if (!start || document.activeElement === dialog ||
          (event.shiftKey ? document.activeElement === start : document.activeElement === end)) {
          event.preventDefault();
          (event.shiftKey ? end || dialog : start || dialog).focus();
        }
      }
    };
    document.addEventListener('focusin', contain, true);
    document.addEventListener('keydown', navigate, true);
    return () => {
      const wasTop = isTop();
      openDialogs.splice(openDialogs.indexOf(dialog), 1);
      document.removeEventListener('focusin', contain, true);
      document.removeEventListener('keydown', navigate, true);
      if (wasTop && opener instanceof HTMLElement && opener.isConnected) opener.focus();
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const maxWidthClass = {
    sm: 'max-w-sm',
    md: 'max-w-md',
    lg: 'max-w-lg',
    xl: 'max-w-xl',
    '2xl': 'max-w-2xl',
    '3xl': 'max-w-3xl',
    '4xl': 'max-w-4xl',
    '640': 'max-w-[640px]',
    wide: 'max-w-[1400px]',
  }[maxWidth];

  return (
    <div className="fixed inset-0 z-[100] overflow-y-auto overscroll-contain">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-xs transition-opacity"
        onClick={busy ? undefined : onClose}
      />

      {/* Modal Card */}
      <div className="flex min-h-full items-center justify-center p-4 text-center">
        <div
          ref={panel}
          tabIndex={-1}
          aria-busy={busy || undefined}
          role="dialog"
          aria-modal="true"
          aria-label={title}
          className={`relative w-full ${maxWidthClass} transform overflow-hidden rounded-2xl bg-white text-left shadow-2xl transition-all border border-gray-100 flex flex-col ${compactHeight ? 'max-h-[80dvh]' : maxWidth === 'wide' ? 'max-h-[calc(100vh-32px)]' : 'max-h-[90vh]'}`}
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="flex shrink-0 items-center justify-between border-b border-gray-100 px-6 py-4">
            <h3 className="text-lg font-semibold text-gray-900">{title}</h3>
            <button
              onClick={onClose}
              type="button"
              disabled={busy}
              aria-label="ปิดหน้าต่าง"
              className="rounded-lg p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-600 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
          {headerContent && <div className="shrink-0">{headerContent}</div>}

          {/* Body */}
          <div className="min-h-0 overflow-y-auto overscroll-contain px-6 py-4 flex-1">
            {children}
          </div>

          {/* Footer */}
          {footer && (
            <div className="shrink-0 border-t border-gray-100 bg-gray-50 px-6 py-3 flex flex-wrap items-center justify-end gap-3 rounded-b-2xl">
              {footer}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
