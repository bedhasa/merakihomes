import React, { useEffect, useId, useRef } from 'react';

export const ConfirmDialog: React.FC<{
  open: boolean;
  title: string;
  body: React.ReactNode;
  /** Leave empty to show only the cancel button (for "can't do this" explanations). */
  confirmLabel: string;
  cancelLabel?: string;
  danger?: boolean;
  busy?: boolean;
  busyLabel?: string;
  confirmDisabled?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
  children?: React.ReactNode;
}> = ({
  open,
  title,
  body,
  confirmLabel,
  cancelLabel = 'Cancel',
  danger,
  busy,
  busyLabel = 'Working…',
  confirmDisabled,
  onCancel,
  onConfirm,
  children,
}) => {
  const titleId = useId();
  const cancelRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const opener = document.activeElement as HTMLElement | null;
    // Focus the safe choice first, so Enter never confirms a destructive action by accident.
    cancelRef.current?.focus();
    return () => opener?.focus?.();
  }, [open]);
  if (!open) return null;
  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-labelledby={titleId}
      className="fixed inset-0 z-[60] grid place-items-center bg-[#142B4A]/50 p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget && !busy) onCancel();
      }}
      onKeyDown={(e) => {
        if (e.key === 'Escape' && !busy) {
          e.stopPropagation();
          onCancel();
        }
      }}
    >
      <section className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl">
        <h2 id={titleId} className="text-lg font-bold text-[#142B4A]">
          {title}
        </h2>
        <div className="mt-2 text-sm leading-6 text-slate-600">{body}</div>
        {children}
        <div className="mt-6 flex justify-end gap-2">
          <button
            ref={cancelRef}
            type="button"
            disabled={busy}
            onClick={onCancel}
            className="min-h-10 rounded-lg border border-slate-300 px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#142B4A]/30"
          >
            {confirmLabel ? cancelLabel : 'Close'}
          </button>
          {confirmLabel ? (
            <button
              type="button"
              disabled={busy || confirmDisabled}
              onClick={onConfirm}
              className={`min-h-10 rounded-lg px-4 text-sm font-semibold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:opacity-50 ${danger ? 'bg-[#B42318] hover:bg-[#9a1e14] focus-visible:ring-red-300' : 'bg-[#142B4A] hover:bg-[#1d3a60] focus-visible:ring-[#D4A853]'}`}
            >
              {busy ? busyLabel : confirmLabel}
            </button>
          ) : null}
        </div>
      </section>
    </div>
  );
};
