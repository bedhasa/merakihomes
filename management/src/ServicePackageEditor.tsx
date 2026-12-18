import React, { useEffect, useMemo, useState } from 'react';
import { Plus } from 'lucide-react';
import { ImageUploadField } from './ImageUploadField';
import {
  ApiError,
  createManagementServicePackage,
  deleteManagementServicePackage,
  getManagementServicePackages,
  ManagementServicePackage,
  saveManagementServicePackage,
} from '@shared/api';
import { ConfirmDialog } from './ConfirmDialog';
import {
  AmharicPreview,
  dangerTextButton,
  EmptyState,
  errorText,
  Field,
  formatMoney,
  inputClass,
  ListSkeleton,
  LoadError,
  primaryButton,
  RowMenu,
  secondaryButton,
  SidePanel,
  StatusBadge,
  textareaClass,
  toast,
  useUnsavedChanges,
} from './catalogue/kit';

type Confirm =
  | { kind: 'delete'; pkg: ManagementServicePackage }
  | { kind: 'booked'; pkg: ManagementServicePackage }
  | null;

export const ServicePackages: React.FC<{
  serviceId: string;
  serviceName: string;
  onVisibleCountChange: (count: number) => void;
}> = ({ serviceId, serviceName, onVisibleCountChange }) => {
  const [rows, setRows] = useState<ManagementServicePackage[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [loadError, setLoadError] = useState('');
  const [panel, setPanel] = useState<{ pkg: ManagementServicePackage | null } | null>(null);
  const [confirm, setConfirm] = useState<Confirm>(null);
  const [busy, setBusy] = useState(false);

  const load = () =>
    getManagementServicePackages(serviceId)
      .then((list) => {
        setRows(list);
        setStatus('ready');
        onVisibleCountChange(list.filter((p) => p.is_active).length);
      })
      .catch((e) => {
        setLoadError(errorText(e));
        setStatus('error');
      });
  useEffect(() => {
    void load();
  }, [serviceId]);

  const setVisible = async (pkg: ManagementServicePackage, visible: boolean) => {
    setBusy(true);
    try {
      await saveManagementServicePackage(serviceId, {
        ...pkg,
        base_price: Number(pkg.base_price),
        is_active: visible,
      });
      toast(visible ? `${pkg.name} is now visible to customers` : `${pkg.name} is now hidden from customers`);
      setConfirm(null);
      await load();
    } catch (e) {
      toast(errorText(e), 'error');
    } finally {
      setBusy(false);
    }
  };
  const remove = async (pkg: ManagementServicePackage) => {
    setBusy(true);
    try {
      await deleteManagementServicePackage(serviceId, pkg.id);
      toast(`${pkg.name} deleted`);
      setConfirm(null);
      setPanel(null);
      await load();
    } catch (e) {
      if (e instanceof ApiError && e.status === 409) setConfirm({ kind: 'booked', pkg });
      else {
        toast(errorText(e), 'error');
        setConfirm(null);
      }
    } finally {
      setBusy(false);
    }
  };

  const addButton = (
    <button type="button" onClick={() => setPanel({ pkg: null })} className={primaryButton}>
      <Plus size={16} aria-hidden />
      Add package
    </button>
  );

  return (
    <section>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <p className="max-w-xl text-sm leading-6 text-slate-500">
          Packages are the options customers choose when they book {serviceName}, each with its own price and
          duration.
        </p>
        {status === 'ready' && rows.length ? addButton : null}
      </div>
      {status === 'loading' ? (
        <ListSkeleton rows={2} />
      ) : status === 'error' ? (
        <LoadError message={loadError} onRetry={() => void load()} />
      ) : !rows.length ? (
        <EmptyState
          title="No packages yet"
          body={`Customers can't book ${serviceName} until it has at least one package, for example "Standard clean" or "Deep clean".`}
          action={addButton}
        />
      ) : (
        <div className="rounded-xl border border-slate-200 bg-white">
          <ul className="divide-y divide-slate-100">
            {rows.map((p) => (
              <li
                key={p.id}
                className="grid grid-cols-[minmax(0,1fr)_36px] items-center gap-4 px-4 py-3.5 transition hover:bg-slate-50/70 md:grid-cols-[minmax(0,1fr)_140px_100px_96px_36px]"
              >
                <button
                  type="button"
                  onClick={() => setPanel({ pkg: p })}
                  className="min-w-0 rounded-lg text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#142B4A]/30"
                >
                  <span className="block truncate font-semibold text-[#142B4A]">{p.name}</span>
                  <span className="block truncate text-xs text-slate-500">
                    {p.name_am || 'Amharic translation pending'}
                  </span>
                  {p.description ? (
                    <span className="mt-0.5 line-clamp-1 block text-xs text-slate-500">{p.description}</span>
                  ) : null}
                  <span className="mt-1 flex flex-wrap items-center gap-2 md:hidden">
                    <StatusBadge visible={p.is_active} />
                    <span className="text-xs text-slate-600">
                      {formatMoney(p.base_price, p.currency)}, {p.estimated_duration_minutes} min
                    </span>
                  </span>
                </button>
                <span className="hidden text-sm font-semibold text-slate-800 md:block">
                  {formatMoney(p.base_price, p.currency)}
                </span>
                <span className="hidden text-sm text-slate-600 md:block">{p.estimated_duration_minutes} min</span>
                <span className="hidden md:block">
                  <StatusBadge visible={p.is_active} />
                </span>
                <RowMenu
                  label={`Actions for ${p.name}`}
                  items={[
                    { label: 'Edit', onSelect: () => setPanel({ pkg: p }) },
                    p.is_active
                      ? { label: 'Hide from customers', onSelect: () => void setVisible(p, false) }
                      : { label: 'Show to customers', onSelect: () => void setVisible(p, true) },
                    { label: 'Delete', danger: true, onSelect: () => setConfirm({ kind: 'delete', pkg: p }) },
                  ]}
                />
              </li>
            ))}
          </ul>
        </div>
      )}

      {panel ? (
        <PackagePanel
          key={panel.pkg?.id || 'new'}
          serviceId={serviceId}
          serviceName={serviceName}
          pkg={panel.pkg}
          onClose={() => setPanel(null)}
          onSaved={() => {
            setPanel(null);
            void load();
          }}
          onDelete={(pkg) => setConfirm({ kind: 'delete', pkg })}
        />
      ) : null}

      {confirm?.kind === 'delete' ? (
        <ConfirmDialog
          open
          title={`Delete ${confirm.pkg.name}?`}
          body="This permanently removes the package. A package that has been booked can't be deleted; you can hide it instead."
          confirmLabel="Delete package"
          danger
          busy={busy}
          busyLabel="Deleting…"
          onCancel={() => setConfirm(null)}
          onConfirm={() => void remove(confirm.pkg)}
        />
      ) : confirm?.kind === 'booked' ? (
        <ConfirmDialog
          open
          title={`${confirm.pkg.name} can't be deleted`}
          body={
            confirm.pkg.is_active
              ? 'Customers have booked this package, and their bookings need it. Hide it instead to stop new bookings.'
              : 'Customers have booked this package, and their bookings need it. It is already hidden, so it cannot be booked again.'
          }
          confirmLabel={confirm.pkg.is_active ? 'Hide package' : ''}
          busy={busy}
          busyLabel="Hiding…"
          onCancel={() => setConfirm(null)}
          onConfirm={() => void setVisible(confirm.pkg, false)}
        />
      ) : null}
    </section>
  );
};

const PackagePanel: React.FC<{
  serviceId: string;
  serviceName: string;
  pkg: ManagementServicePackage | null;
  onClose: () => void;
  onSaved: () => void;
  onDelete: (pkg: ManagementServicePackage) => void;
}> = ({ serviceId, serviceName, pkg, onClose, onSaved, onDelete }) => {
  const editing = pkg !== null;
  const initial = useMemo(
    () => ({
      name: pkg?.name ?? '',
      description: pkg?.description ?? '',
      price: pkg ? String(Number(pkg.base_price)) : '',
      currency: (pkg?.currency ?? 'ETB') as 'ETB' | 'USD',
      duration: String(pkg?.estimated_duration_minutes ?? 60),
      image: pkg?.image ?? '',
      features: (pkg?.features ?? []).join('\n'),
      suitableFor: pkg?.suitable_for ?? '',
      requirements: pkg?.requirements ?? '',
      exclusions: pkg?.exclusions ?? '',
      displayOrder: String(pkg?.display_order ?? 0),
    }),
    [pkg],
  );
  const [form, setForm] = useState(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);
  const dirty = JSON.stringify(form) !== JSON.stringify(initial);
  const release = useUnsavedChanges(dirty);

  const set = (patch: Partial<typeof form>) => {
    setForm((f) => ({ ...f, ...patch }));
    setErrors((prev) => {
      const next = { ...prev };
      Object.keys(patch).forEach((k) => delete next[k]);
      return next;
    });
  };
  const close = () => {
    if (dirty && !window.confirm('Discard your unsaved changes?')) return;
    onClose();
  };
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const found: Record<string, string> = {};
    if (!form.name.trim()) found.name = 'Enter a package name.';
    if (form.price.trim() === '' || !(Number(form.price) >= 0)) found.price = 'Enter the package price.';
    const minutes = Number(form.duration);
    if (!Number.isInteger(minutes) || minutes < 1 || minutes > 1440)
      found.duration = 'Enter a duration between 1 and 1440 minutes.';
    setErrors(found);
    setFormError('');
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      const values = {
        name: form.name.trim(),
        description: form.description.trim(),
        base_price: Number(form.price),
        currency: form.currency,
        estimated_duration_minutes: minutes,
        image: form.image,
        features: form.features.split('\n').map(value=>value.trim()).filter(Boolean),
        suitable_for: form.suitableFor.trim(),
        requirements: form.requirements.trim(),
        exclusions: form.exclusions.trim(),
        display_order: Number(form.displayOrder),
      };
      if (editing) {
        await saveManagementServicePackage(serviceId, { ...pkg, ...values });
        toast('Changes saved');
      } else {
        await createManagementServicePackage(serviceId, { ...values, is_active: true });
        toast(`${values.name} added`);
      }
      release();
      onSaved();
    } catch (err) {
      setFormError(errorText(err));
    } finally {
      setBusy(false);
    }
  };
  return (
    <SidePanel
      open
      title={editing ? 'Edit package' : 'Add package'}
      description={serviceName}
      onClose={close}
      footer={
        <>
          {editing ? (
            <button type="button" onClick={() => onDelete(pkg)} className={`${dangerTextButton} mr-auto`}>
              Delete package
            </button>
          ) : (
            <span className="mr-auto" />
          )}
          <button type="button" onClick={close} className={secondaryButton}>
            Cancel
          </button>
          <button type="submit" form="package-form" disabled={busy} className={primaryButton}>
            {busy ? 'Saving…' : editing ? 'Save changes' : 'Add package'}
          </button>
        </>
      }
    >
      <form id="package-form" noValidate onSubmit={(e) => void submit(e)} className="space-y-5">
        {formError ? (
          <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">
            {formError}
          </p>
        ) : null}
        <Field label="Name" htmlFor="package-name" error={errors.name}>
          <input
            id="package-name"
            value={form.name}
            aria-invalid={Boolean(errors.name)}
            placeholder="e.g. Standard clean"
            onChange={(e) => set({ name: e.target.value })}
            className={inputClass}
          />
        </Field>
        <Field
          label="Description"
          htmlFor="package-description"
          optional
          hint="What's included and anything not covered."
        >
          <textarea
            id="package-description"
            rows={3}
            value={form.description}
            onChange={(e) => set({ description: e.target.value })}
            className={textareaClass}
          />
        </Field>
        <Field label="Suitable for" htmlFor="package-suitable-for" optional><textarea id="package-suitable-for" rows={2} value={form.suitableFor} onChange={(e) => set({ suitableFor: e.target.value })} className={textareaClass} /></Field>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Requirements" htmlFor="package-requirements" optional><textarea id="package-requirements" rows={2} value={form.requirements} onChange={(e) => set({ requirements: e.target.value })} className={textareaClass} /></Field>
          <Field label="Exclusions" htmlFor="package-exclusions" optional><textarea id="package-exclusions" rows={2} value={form.exclusions} onChange={(e) => set({ exclusions: e.target.value })} className={textareaClass} /></Field>
        </div>
        <ImageUploadField label="Package image" value={form.image} onChange={image=>set({image})} hint="Upload or replace the public package image." />
        <Field label="Features and inclusions" htmlFor="package-features" optional hint="One feature per line."><textarea id="package-features" rows={4} value={form.features} onChange={e=>set({features:e.target.value})} className={textareaClass}/></Field>
        <div className="grid gap-5 sm:grid-cols-[1fr_110px_1fr]">
          <Field label="Price" htmlFor="package-price" error={errors.price}>
            <input
              id="package-price"
              type="number"
              min="0"
              step="1"
              inputMode="decimal"
              value={form.price}
              aria-invalid={Boolean(errors.price)}
              onChange={(e) => set({ price: e.target.value })}
              className={inputClass}
            />
          </Field>
          <Field label="Currency" htmlFor="package-currency">
            <select
              id="package-currency"
              value={form.currency}
              onChange={(e) => set({ currency: e.target.value as 'ETB' | 'USD' })}
              className={inputClass}
            >
              <option value="ETB">ETB</option>
              <option value="USD">USD</option>
            </select>
          </Field>
          <Field label="Duration (min)" htmlFor="package-duration" error={errors.duration}>
            <input
              id="package-duration"
              type="number"
              min="1"
              max="1440"
              step="1"
              value={form.duration}
              aria-invalid={Boolean(errors.duration)}
              onChange={(e) => set({ duration: e.target.value })}
              className={inputClass}
            />
          </Field>
        </div>
        <Field label="Display order" htmlFor="package-order"><input id="package-order" type="number" min="0" value={form.displayOrder} onChange={e=>set({displayOrder:e.target.value})} className={inputClass}/></Field>
        <p className="text-xs leading-5 text-slate-500">
          Customers are always charged the price saved here, even if they opened the booking form earlier.
        </p>
        {editing ? <AmharicPreview name={pkg.name_am} description={pkg.description_am} /> : null}
      </form>
    </SidePanel>
  );
};
