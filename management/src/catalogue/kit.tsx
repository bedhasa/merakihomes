import React, { useEffect, useId, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { ArrowDown, ArrowUp, Lock, MoreHorizontal, X } from 'lucide-react';
import { ApiError } from '@shared/api';

// Shared building blocks for the catalogue screens (categories, services, packages, questions).
// One vocabulary everywhere: Visible / Hidden, "Save changes", "Delete <thing>".

export const NAVY = '#142B4A';

/** Base look for inputs and selects, without margin or width (for toolbars). */
export const controlClass =
  'h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-800 outline-none transition focus:border-[#142B4A] focus:ring-2 focus:ring-[#142B4A]/15 aria-[invalid=true]:border-red-400';
export const inputClass = `${controlClass} mt-1.5 w-full`;
export const textareaClass =
  'mt-1.5 w-full rounded-lg border border-slate-300 bg-white p-3 text-sm leading-6 text-slate-800 outline-none transition focus:border-[#142B4A] focus:ring-2 focus:ring-[#142B4A]/15 aria-[invalid=true]:border-red-400';
export const primaryButton =
  'inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-[#142B4A] px-4 text-sm font-semibold text-white transition hover:bg-[#1d3a60] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4A853] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50';
export const secondaryButton =
  'inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#142B4A]/30 disabled:cursor-not-allowed disabled:opacity-50';
export const dangerTextButton =
  'inline-flex min-h-10 items-center justify-center gap-2 rounded-lg px-3 text-sm font-semibold text-[#B42318] transition hover:bg-red-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-300 disabled:opacity-50';

export const errorText = (e: unknown) =>
  e instanceof ApiError ? e.message : 'The server could not be reached. Check your connection and try again.';

export const formatMoney = (amount: string | number, currency = 'ETB') =>
  `${currency} ${Number(amount || 0).toLocaleString('en-US', { maximumFractionDigits: 2 })}`;

export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/* ---------- Toasts ---------- */

type ToastItem = { id: number; text: string; tone: 'success' | 'error' };
let toastItems: ToastItem[] = [];
let toastSeq = 0;
const toastListeners = new Set<(items: ToastItem[]) => void>();
const emitToasts = () => toastListeners.forEach((fn) => fn(toastItems));

export function toast(text: string, tone: ToastItem['tone'] = 'success') {
  const item = { id: ++toastSeq, text, tone };
  toastItems = [...toastItems, item].slice(-3);
  emitToasts();
  window.setTimeout(
    () => {
      toastItems = toastItems.filter((t) => t.id !== item.id);
      emitToasts();
    },
    tone === 'error' ? 7000 : 4000,
  );
}

export const Toaster: React.FC = () => {
  const [items, setItems] = useState<ToastItem[]>(toastItems);
  useEffect(() => {
    toastListeners.add(setItems);
    return () => {
      toastListeners.delete(setItems);
    };
  }, []);
  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed bottom-5 left-4 z-[70] flex w-[min(calc(100vw-2rem),380px)] flex-col gap-2 md:left-[272px]"
    >
      {items.map((t) => (
        <p
          key={t.id}
          role={t.tone === 'error' ? 'alert' : 'status'}
          className={`pointer-events-auto rounded-lg px-4 py-3 text-sm font-medium shadow-lg ${t.tone === 'error' ? 'bg-[#B42318] text-white' : 'bg-[#142B4A] text-white'}`}
        >
          {t.text}
        </p>
      ))}
    </div>
  );
};

/* ---------- Unsaved changes guard ---------- */

const dirtySources = new Set<string>();
const LEAVE_MESSAGE = 'You have unsaved changes. Leave without saving?';

/**
 * Registers a source of unsaved edits for as long as `dirty` is true and the component is mounted.
 * Returns `release`, to call right after a successful save that navigates or closes straight away.
 */
export function useUnsavedChanges(dirty: boolean): () => void {
  const key = useId();
  useEffect(() => {
    if (!dirty) return;
    dirtySources.add(key);
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => {
      dirtySources.delete(key);
      window.removeEventListener('beforeunload', onBeforeUnload);
    };
  }, [dirty, key]);
  return () => {
    dirtySources.delete(key);
  };
}

/** True when it is fine to navigate away (nothing unsaved, or the person confirmed). */
export function confirmLeave(): boolean {
  if (!dirtySources.size) return true;
  const ok = window.confirm(LEAVE_MESSAGE);
  if (ok) dirtySources.clear();
  return ok;
}

/* ---------- Form pieces ---------- */

export const Field: React.FC<{
  label: string;
  htmlFor: string;
  hint?: React.ReactNode;
  error?: string;
  optional?: boolean;
  className?: string;
  children: React.ReactNode;
}> = ({ label, htmlFor, hint, error, optional, className = '', children }) => (
  <div className={className}>
    <label htmlFor={htmlFor} className="text-[13px] font-semibold text-slate-800">
      {label}
      {optional ? <span className="ml-1 font-normal text-slate-500">(optional)</span> : null}
    </label>
    {children}
    {error ? (
      <p id={`${htmlFor}-error`} className="mt-1.5 text-xs font-medium text-red-700">
        {error}
      </p>
    ) : hint ? (
      <p id={`${htmlFor}-hint`} className="mt-1.5 text-xs leading-5 text-slate-500">
        {hint}
      </p>
    ) : null}
  </div>
);

/** The public URL segment. Editable only while creating; locked afterwards because links depend on it. */
export const WebAddressField: React.FC<{
  id: string;
  prefix: string;
  value: string;
  locked?: boolean;
  error?: string;
  hint?: string;
  onChange?: (value: string) => void;
}> = ({ id, prefix, value, locked, error, hint, onChange }) => (
  <Field
    label="Web address"
    htmlFor={id}
    error={error}
    hint={locked ? "Can't be changed after creation, so existing links keep working." : hint}
  >
    <div
      className={`mt-1.5 flex h-10 items-center overflow-hidden rounded-lg border text-sm ${error ? 'border-red-400' : 'border-slate-300'} ${locked ? 'bg-slate-50' : 'bg-white focus-within:border-[#142B4A] focus-within:ring-2 focus-within:ring-[#142B4A]/15'}`}
    >
      <span className="shrink-0 pl-3 text-slate-500">{prefix}</span>
      <input
        id={id}
        value={value}
        readOnly={locked}
        aria-invalid={Boolean(error)}
        onChange={(e) => onChange?.(e.target.value)}
        className={`h-full min-w-0 flex-1 bg-transparent pr-3 outline-none ${locked ? 'text-slate-500' : 'text-slate-800'}`}
      />
      {locked ? <Lock size={14} className="mr-3 shrink-0 text-slate-400" aria-hidden /> : null}
    </div>
  </Field>
);

/** Read-only view of the machine translation, with a plain explanation when it is not there yet. */
export const AmharicPreview: React.FC<{ name?: string | null; description?: string | null }> = ({
  name,
  description,
}) => (
  <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 p-3.5">
    <p className="text-[13px] font-semibold text-slate-800">Amharic</p>
    {name ? (
      <>
        <p className="mt-1.5 text-sm text-slate-800">{name}</p>
        {description ? <p className="mt-1 text-sm leading-6 text-slate-600">{description}</p> : null}
        <p className="mt-2 text-xs text-slate-500">
          Translated automatically when you save. Edit the English to update it.
        </p>
      </>
    ) : (
      <p className="mt-1.5 text-xs leading-5 text-slate-500">
        Not translated yet. A translation is created when you save; until then Amharic visitors see the English
        text.
      </p>
    )}
  </div>
);

export const StatusBadge: React.FC<{ visible: boolean }> = ({ visible }) => (
  <span
    className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${visible ? 'bg-emerald-50 text-emerald-800' : 'bg-slate-100 text-slate-600'}`}
  >
    <span className={`h-1.5 w-1.5 rounded-full ${visible ? 'bg-emerald-600' : 'bg-slate-400'}`} aria-hidden />
    {visible ? 'Visible' : 'Hidden'}
  </span>
);

export const Thumb: React.FC<{ src?: string; name: string; size?: 'sm' | 'lg' }> = ({ src, name, size = 'sm' }) => {
  const box = size === 'lg' ? 'h-16 w-16 rounded-xl' : 'h-11 w-11 rounded-lg';
  return src ? (
    <img src={src} alt="" className={`${box} shrink-0 object-cover`} />
  ) : (
    <span
      className={`${box} grid shrink-0 place-items-center bg-[#E9EFF5] text-sm font-bold text-[#142B4A]`}
      aria-hidden
    >
      {name.trim().slice(0, 1).toUpperCase() || '?'}
    </span>
  );
};

export const ReorderButtons: React.FC<{
  name: string;
  canUp: boolean;
  canDown: boolean;
  disabled?: boolean;
  onMove: (direction: -1 | 1) => void;
}> = ({ name, canUp, canDown, disabled, onMove }) => (
  <div className="flex shrink-0 flex-col">
    <button
      type="button"
      aria-label={`Move ${name} up`}
      disabled={!canUp || disabled}
      onClick={(e) => {
        e.stopPropagation();
        onMove(-1);
      }}
      className="grid h-6 w-7 place-items-center rounded text-slate-400 transition hover:bg-slate-100 hover:text-[#142B4A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#142B4A]/30 disabled:invisible"
    >
      <ArrowUp size={14} />
    </button>
    <button
      type="button"
      aria-label={`Move ${name} down`}
      disabled={!canDown || disabled}
      onClick={(e) => {
        e.stopPropagation();
        onMove(1);
      }}
      className="grid h-6 w-7 place-items-center rounded text-slate-400 transition hover:bg-slate-100 hover:text-[#142B4A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#142B4A]/30 disabled:invisible"
    >
      <ArrowDown size={14} />
    </button>
  </div>
);

/* ---------- Row actions menu ---------- */

export type MenuItem = { label: string; onSelect: () => void; danger?: boolean; disabled?: boolean };

export const RowMenu: React.FC<{ label: string; items: MenuItem[] }> = ({ label, items }) => {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const menuId = useId();
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    root.current?.querySelector<HTMLButtonElement>('[role=menuitem]:not(:disabled)')?.focus();
    return () => document.removeEventListener('mousedown', onDown);
  }, [open]);
  const moveFocus = (step: number) => {
    const nodes = [...(root.current?.querySelectorAll<HTMLButtonElement>('[role=menuitem]:not(:disabled)') || [])];
    const at = nodes.indexOf(document.activeElement as HTMLButtonElement);
    nodes[(at + step + nodes.length) % nodes.length]?.focus();
  };
  return (
    <div
      ref={root}
      className="relative shrink-0"
      onClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => {
        if (!open) return;
        if (e.key === 'Escape') {
          setOpen(false);
          root.current?.querySelector<HTMLButtonElement>('button')?.focus();
        } else if (e.key === 'ArrowDown') {
          e.preventDefault();
          moveFocus(1);
        } else if (e.key === 'ArrowUp') {
          e.preventDefault();
          moveFocus(-1);
        }
      }}
    >
      <button
        type="button"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => setOpen((v) => !v)}
        className="grid h-9 w-9 place-items-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-[#142B4A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#142B4A]/30"
      >
        <MoreHorizontal size={18} />
      </button>
      {open ? (
        <div
          id={menuId}
          role="menu"
          className="absolute right-0 top-10 z-40 min-w-[200px] overflow-hidden rounded-lg border border-slate-200 bg-white py-1 shadow-lg"
        >
          {items.map((item) => (
            <button
              key={item.label}
              type="button"
              role="menuitem"
              disabled={item.disabled}
              onClick={() => {
                setOpen(false);
                item.onSelect();
              }}
              className={`block w-full px-3.5 py-2 text-left text-sm transition focus:outline-none disabled:opacity-40 ${item.danger ? 'text-[#B42318] hover:bg-red-50 focus:bg-red-50' : 'text-slate-700 hover:bg-slate-50 focus:bg-slate-50'}`}
            >
              {item.label}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
};

/* ---------- Side panel ---------- */

export const SidePanel: React.FC<{
  open: boolean;
  title: string;
  description?: string;
  onClose: () => void;
  footer: React.ReactNode;
  children: React.ReactNode;
}> = ({ open, title, description, onClose, footer, children }) => {
  const reduce = useReducedMotion();
  const panel = useRef<HTMLElement>(null);
  const titleId = useId();
  useEffect(() => {
    if (!open) return;
    const opener = document.activeElement as HTMLElement | null;
    const t = window.setTimeout(() => {
      const first = panel.current?.querySelector<HTMLElement>('input:not([readonly]),textarea,select');
      (first || panel.current)?.focus();
    }, 60);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.clearTimeout(t);
      document.body.style.overflow = prevOverflow;
      opener?.focus?.();
    };
  }, [open]);
  return (
    <AnimatePresence>
      {open ? (
        <div className="fixed inset-0 z-[55]">
          <motion.div
            className="absolute inset-0 bg-[#142B4A]/40"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reduce ? 0 : 0.18 }}
            onClick={onClose}
            aria-hidden
          />
          <motion.section
            ref={panel}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            tabIndex={-1}
            initial={reduce ? false : { x: 48, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={reduce ? { opacity: 0 } : { x: 48, opacity: 0 }}
            transition={{ duration: reduce ? 0 : 0.22, ease: [0.2, 0.8, 0.2, 1] }}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                e.stopPropagation();
                onClose();
              }
            }}
            className="absolute inset-y-0 right-0 flex w-full max-w-[540px] flex-col bg-white shadow-2xl outline-none"
          >
            <header className="flex items-start justify-between gap-4 border-b border-slate-200 px-6 py-5">
              <div>
                <h2 id={titleId} className="text-lg font-bold text-[#142B4A]">
                  {title}
                </h2>
                {description ? <p className="mt-1 text-sm text-slate-500">{description}</p> : null}
              </div>
              <button
                type="button"
                aria-label="Close"
                onClick={onClose}
                className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-slate-500 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#142B4A]/30"
              >
                <X size={18} />
              </button>
            </header>
            <div className="flex-1 overflow-y-auto px-6 py-5">{children}</div>
            <footer className="flex items-center gap-2 border-t border-slate-200 bg-white px-6 py-4">{footer}</footer>
          </motion.section>
        </div>
      ) : null}
    </AnimatePresence>
  );
};

/* ---------- Save bar ---------- */

export const SaveBar: React.FC<{
  visible: boolean;
  busy: boolean;
  onDiscard: () => void;
  onSave: () => void;
  saveLabel?: string;
}> = ({ visible, busy, onDiscard, onSave, saveLabel = 'Save changes' }) =>
  visible ? (
    <div className="sticky bottom-0 z-20 -mx-4 mt-6 border-t border-slate-200 bg-white/95 px-4 py-3 backdrop-blur sm:-mx-7 sm:px-7 lg:-mx-9 lg:px-9">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm font-medium text-slate-700">You have unsaved changes</p>
        <div className="flex gap-2">
          <button type="button" disabled={busy} onClick={onDiscard} className={secondaryButton}>
            Discard
          </button>
          <button type="button" disabled={busy} onClick={onSave} className={primaryButton}>
            {busy ? 'Saving…' : saveLabel}
          </button>
        </div>
      </div>
    </div>
  ) : null;

/* ---------- Page header & states ---------- */

export const PageHeader: React.FC<{ title: string; description: string; action?: React.ReactNode }> = ({
  title,
  description,
  action,
}) => (
  <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
    <div className="max-w-2xl">
      <h1 className="text-[26px] font-bold text-[#142B4A]">{title}</h1>
      <p className="mt-1.5 text-sm leading-6 text-slate-500">{description}</p>
    </div>
    {action}
  </div>
);

export const LoadError: React.FC<{ message: string; onRetry: () => void }> = ({ message, onRetry }) => (
  <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-red-50 p-4">
    <p className="text-sm text-red-800">{message}</p>
    <button type="button" onClick={onRetry} className={secondaryButton}>
      Try again
    </button>
  </div>
);

export const ListSkeleton: React.FC<{ rows?: number }> = ({ rows = 3 }) => (
  <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white" aria-busy="true">
    {Array.from({ length: rows }, (_, i) => (
      <div key={i} className="flex items-center gap-4 px-4 py-4">
        <span className="h-11 w-11 animate-pulse rounded-lg bg-slate-100" />
        <span className="h-4 w-48 animate-pulse rounded bg-slate-100" />
      </div>
    ))}
  </div>
);

export const EmptyState: React.FC<{ title: string; body: string; action?: React.ReactNode }> = ({
  title,
  body,
  action,
}) => (
  <div className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
    <h2 className="text-base font-bold text-[#142B4A]">{title}</h2>
    <p className="mx-auto mt-1.5 max-w-md text-sm leading-6 text-slate-500">{body}</p>
    {action ? <div className="mt-5 flex justify-center">{action}</div> : null}
  </div>
);
