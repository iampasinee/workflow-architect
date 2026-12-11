import React, { useId, useLayoutEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { EllipsisVertical } from 'lucide-react';

interface RowAction {
  label: string;
  icon: React.ElementType;
  run: () => void;
  destructive?: boolean;
  disabled?: boolean;
}

interface RowActionMenuProps {
  label: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  actions: RowAction[];
}

export function RowActionMenu({ label, open, onOpenChange, actions }: RowActionMenuProps) {
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const focusLast = useRef(false);
  const onChange = useRef(onOpenChange);
  onChange.current = onOpenChange;

  const dismiss = (restoreFocus: boolean) => {
    if (restoreFocus) trigger.current?.focus();
    onChange.current(false);
  };

  useLayoutEffect(() => {
    const anchor = trigger.current;
    const panel = menu.current;
    if (!open || !anchor || !panel) return;

    const position = () => {
      const rect = anchor.getBoundingClientRect();
      const viewportWidth = document.documentElement.clientWidth;
      const viewportHeight = document.documentElement.clientHeight;
      const margin = 8;
      const gap = 4;
      const clip = anchor.closest('.overflow-x-auto')?.getBoundingClientRect();
      if (rect.bottom < 0 || rect.top > viewportHeight ||
          (clip && (rect.right <= clip.left || rect.left >= clip.right || rect.bottom <= clip.top || rect.top >= clip.bottom))) {
        onChange.current(false);
        return;
      }
      const { width, height } = panel.getBoundingClientRect();
      const above = rect.top - gap - height;
      const below = rect.bottom + gap;
      panel.style.left = Math.max(margin, Math.min(rect.right - width, viewportWidth - width - margin)) + 'px';
      panel.style.top = Math.max(margin, Math.min(
        below + height <= viewportHeight - margin ? below : above,
        viewportHeight - height - margin,
      )) + 'px';
    };
    position();
    const buttons = panel.querySelectorAll<HTMLButtonElement>('[role="menuitem"]');
    buttons[focusLast.current ? buttons.length - 1 : 0]?.focus({ preventScroll: true });
    const outside = (event: PointerEvent) => {
      if (event.target instanceof Node && !panel.contains(event.target) && !anchor.contains(event.target)) {
        if (panel.contains(document.activeElement)) anchor.focus({ preventScroll: true });
        onChange.current(false);
      }
    };
    document.addEventListener('pointerdown', outside);
    window.addEventListener('resize', position);
    window.addEventListener('scroll', position, true);
    return () => {
      document.removeEventListener('pointerdown', outside);
      window.removeEventListener('resize', position);
      window.removeEventListener('scroll', position, true);
    };
  }, [open]);

  return <>
    <button
      ref={trigger}
      type="button"
      aria-label={label}
      aria-haspopup="menu"
      aria-expanded={open}
      aria-controls={open ? id : undefined}
      onClick={() => { focusLast.current = false; onOpenChange(!open); }}
      onKeyDown={(event) => {
        if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
        event.preventDefault();
        focusLast.current = event.key === 'ArrowUp';
        onOpenChange(true);
      }}
      className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-600 hover:bg-blue-50 hover:text-blue-700 focus-visible:outline-2 focus-visible:outline-blue-600 aria-expanded:bg-blue-50 aria-expanded:text-blue-700"
    ><EllipsisVertical className="h-5 w-5" aria-hidden="true" /></button>
    {open && createPortal(<div
      id={id}
      ref={menu}
      role="menu"
      aria-label={label}
      className="fixed z-[90] w-44 max-h-[calc(100dvh-16px)] overflow-y-auto rounded-xl border border-slate-200 bg-white p-1 text-sm shadow-lg"
      onKeyDown={(event) => {
        if (event.key === 'Escape' || event.key === 'Tab') {
          if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); }
          dismiss(true);
          return;
        }
        if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
        event.preventDefault();
        const panel: HTMLDivElement = event.currentTarget;
        const items = Array.from(panel.querySelectorAll<HTMLButtonElement>('[role="menuitem"]'));
        const index = items.indexOf(document.activeElement as HTMLButtonElement);
        const next = event.key === 'Home' ? 0 : event.key === 'End' ? items.length - 1
          : (index + items.length + (event.key === 'ArrowDown' ? 1 : -1)) % items.length;
        items[next]?.focus();
      }}
    >
      {actions.map(({ label: actionLabel, icon: Icon, run, destructive, disabled }) => <React.Fragment key={actionLabel}>
        {destructive && <div role="separator" className="my-1 border-t border-slate-100" />}
        <button type="button" role="menuitem" tabIndex={-1} aria-disabled={disabled || undefined}
          onClick={() => { if (!disabled) { dismiss(true); run(); } }}
          className={`flex min-h-9 w-full items-center gap-2 rounded-lg px-2.5 text-left outline-none aria-disabled:cursor-not-allowed aria-disabled:opacity-45 ${destructive ? 'text-red-700 hover:bg-red-50 focus:bg-red-50' : 'text-slate-700 hover:bg-blue-50 focus:bg-blue-50'}`}
        ><Icon className="h-4 w-4 shrink-0" aria-hidden="true" />{actionLabel}</button>
      </React.Fragment>)}
    </div>, document.body)}
  </>;
}
