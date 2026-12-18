import React, { useEffect, useMemo, useState } from 'react';
import { Plus } from 'lucide-react';
import {
  ApiError,
  createManagementCategory,
  deleteManagementCategory,
  getManagementCategories,
  ManagementCategory,
  saveManagementCategory,
} from '@shared/api';
import { slugify } from '@shared/utils/catalogue';
import { ConfirmDialog } from './ConfirmDialog';
import { ImageUploadField } from './ImageUploadField';
import {
  AmharicPreview,
  dangerTextButton,
  EmptyState,
  errorText,
  Field,
  inputClass,
  ListSkeleton,
  LoadError,
  PageHeader,
  plural,
  primaryButton,
  ReorderButtons,
  RowMenu,
  secondaryButton,
  SidePanel,
  StatusBadge,
  textareaClass,
  Thumb,
  toast,
  useUnsavedChanges,
  WebAddressField,
} from './catalogue/kit';

const SLUG_PATTERN = /^[a-z][a-z0-9-]{1,79}$/;

const payloadOf = (c: ManagementCategory, overrides: Partial<{ active: boolean; displayOrder: number }> = {}) => ({
  name: c.name,
  description: c.description,
  image: c.image,
  benefits: c.benefits || [],
  displayOrder: c.display_order,
  active: c.is_active,
  ...overrides,
});

type PanelState = { mode: 'create' } | { mode: 'edit'; category: ManagementCategory } | null;
type Confirm = { kind: 'delete' | 'hide'; category: ManagementCategory } | null;

export const CategoriesWorkspace: React.FC<{ navigate: (to: string) => void }> = ({ navigate }) => {
  const [rows, setRows] = useState<ManagementCategory[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [loadError, setLoadError] = useState('');
  const [panel, setPanel] = useState<PanelState>(null);
  const [confirm, setConfirm] = useState<Confirm>(null);
  const [working, setWorking] = useState(false);
  const [reordering, setReordering] = useState(false);

  const load = () =>
    getManagementCategories()
      .then((list) => {
        setRows(list);
        setStatus('ready');
      })
      .catch((e) => {
        setLoadError(errorText(e));
        setStatus('error');
      });
  useEffect(() => {
    void load();
  }, []);

  const setVisible = async (c: ManagementCategory, visible: boolean) => {
    setWorking(true);
    try {
      await saveManagementCategory(c.id, payloadOf(c, { active: visible }));
      toast(visible ? `${c.name} is now visible to customers` : `${c.name} is now hidden from customers`);
      setConfirm(null);
      await load();
    } catch (e) {
      toast(errorText(e), 'error');
    } finally {
      setWorking(false);
    }
  };

  const requestHide = (c: ManagementCategory) => {
    if ((c.visible_service_count ?? 0) > 0) setConfirm({ kind: 'hide', category: c });
    else void setVisible(c, false);
  };

  const remove = async (c: ManagementCategory) => {
    setWorking(true);
    try {
      await deleteManagementCategory(c.id);
      toast(`${c.name} deleted`);
      setConfirm(null);
      setPanel(null);
      await load();
    } catch (e) {
      toast(errorText(e), 'error');
      setConfirm(null);
      await load();
    } finally {
      setWorking(false);
    }
  };

  const move = async (index: number, direction: -1 | 1) => {
    const next = [...rows];
    const [item] = next.splice(index, 1);
    next.splice(index + direction, 0, item);
    const renumbered = next.map((c, i) => ({ ...c, display_order: i + 1 }));
    const changed = renumbered.filter((c) => rows.find((r) => r.id === c.id)?.display_order !== c.display_order);
    setRows(renumbered);
    setReordering(true);
    try {
      for (const c of changed) await saveManagementCategory(c.id, payloadOf(c));
    } catch (e) {
      toast(errorText(e), 'error');
      await load();
    } finally {
      setReordering(false);
    }
  };

  const nextOrder = rows.reduce((max, c) => Math.max(max, c.display_order), 0) + 1;
  const newButton = (
    <button type="button" onClick={() => setPanel({ mode: 'create' })} className={primaryButton}>
      <Plus size={16} aria-hidden />
      New category
    </button>
  );

  return (
    <>
      <PageHeader
        title="Categories"
        description="Customers browse categories first, then choose a service inside one. Use the arrows to set the order they appear in."
        action={status === 'ready' && rows.length ? newButton : undefined}
      />
      {status === 'loading' ? (
        <ListSkeleton />
      ) : status === 'error' ? (
        <LoadError message={loadError} onRetry={() => void load()} />
      ) : !rows.length ? (
        <EmptyState
          title="No categories yet"
          body="Create your first category, such as Cleaning or Childcare. Then add services to it."
          action={newButton}
        />
      ) : (
        <div className="rounded-xl border border-slate-200 bg-white">
          <div className="hidden grid-cols-[28px_minmax(0,1fr)_120px_230px_36px] items-center gap-3 border-b border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-500 md:grid">
            <span />
            <span>Category</span>
            <span>Services</span>
            <span>Status</span>
            <span />
          </div>
          <ul className="divide-y divide-slate-100">
            {rows.map((c, index) => {
              const total = c.service_count ?? 0;
              const visibleServices = c.visible_service_count ?? 0;
              return (
                <li
                  key={c.id}
                  className="grid grid-cols-[28px_minmax(0,1fr)_36px] items-center gap-3 px-4 py-3 transition hover:bg-slate-50/70 md:grid-cols-[28px_minmax(0,1fr)_120px_230px_36px]"
                >
                  <ReorderButtons
                    name={c.name}
                    canUp={index > 0}
                    canDown={index < rows.length - 1}
                    disabled={reordering}
                    onMove={(d) => void move(index, d)}
                  />
                  <button
                    type="button"
                    onClick={() => setPanel({ mode: 'edit', category: c })}
                    className="flex min-w-0 items-center gap-3 rounded-lg text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#142B4A]/30"
                  >
                    <Thumb src={c.image} name={c.name} />
                    <span className="min-w-0">
                      <span className="block truncate font-semibold text-[#142B4A]">{c.name}</span>
                      <span className="block truncate text-xs text-slate-500">
                        {c.name_am || 'Amharic translation pending'}
                      </span>
                      <span className="mt-1 flex flex-wrap items-center gap-2 md:hidden">
                        <StatusBadge visible={c.is_active} />
                        <span className="text-xs text-slate-500">{plural(total, 'service')}</span>
                      </span>
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate(`/services?category=${encodeURIComponent(c.id)}`)}
                    className="hidden justify-self-start rounded text-sm text-slate-700 underline-offset-4 hover:text-[#142B4A] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#142B4A]/30 md:block"
                  >
                    {plural(total, 'service')}
                  </button>
                  <div className="hidden md:block">
                    <StatusBadge visible={c.is_active} />
                    {c.is_active && visibleServices === 0 ? (
                      <p className="mt-1 text-xs text-amber-700">Not on website: no visible services</p>
                    ) : null}
                  </div>
                  <RowMenu
                    label={`Actions for ${c.name}`}
                    items={[
                      { label: 'Edit', onSelect: () => setPanel({ mode: 'edit', category: c }) },
                      { label: 'View services', onSelect: () => navigate(`/services?category=${encodeURIComponent(c.id)}`) },
                      c.is_active
                        ? { label: 'Hide from customers', onSelect: () => requestHide(c) }
                        : { label: 'Show to customers', onSelect: () => void setVisible(c, true) },
                      { label: 'Delete', danger: true, onSelect: () => setConfirm({ kind: 'delete', category: c }) },
                    ]}
                  />
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {panel ? (
        <CategoryPanel
          key={panel.mode === 'edit' ? panel.category.id : 'new'}
          category={panel.mode === 'edit' ? panel.category : null}
          nextOrder={nextOrder}
          onClose={() => setPanel(null)}
          onSaved={() => {
            setPanel(null);
            void load();
          }}
          onDelete={(c) => setConfirm({ kind: 'delete', category: c })}
        />
      ) : null}

      <CategoryConfirm
        confirm={confirm}
        busy={working}
        onCancel={() => setConfirm(null)}
        onHide={(c) => void setVisible(c, false)}
        onDelete={(c) => void remove(c)}
      />
    </>
  );
};

const CategoryConfirm: React.FC<{
  confirm: Confirm;
  busy: boolean;
  onCancel: () => void;
  onHide: (c: ManagementCategory) => void;
  onDelete: (c: ManagementCategory) => void;
}> = ({ confirm, busy, onCancel, onHide, onDelete }) => {
  if (!confirm) return null;
  const c = confirm.category;
  const total = c.service_count ?? 0;
  const visibleServices = c.visible_service_count ?? 0;
  if (confirm.kind === 'hide')
    return (
      <ConfirmDialog
        open
        title={`Hide ${c.name}?`}
        body={`Its ${plural(visibleServices, 'visible service')} will also be hidden from customers on the website and mobile app. You can show the category again at any time.`}
        confirmLabel="Hide category"
        busy={busy}
        busyLabel="Hiding…"
        onCancel={onCancel}
        onConfirm={() => onHide(c)}
      />
    );
  if (total > 0)
    return (
      <ConfirmDialog
        open
        title={`${c.name} can't be deleted yet`}
        body={
          <>
            <p>
              It still has {plural(total, 'service')}. Move {total === 1 ? 'it' : 'them'} to another category or
              delete {total === 1 ? 'it' : 'them'} first.
            </p>
            {c.is_active ? <p className="mt-2">To take the category off the website now, hide it instead.</p> : null}
          </>
        }
        confirmLabel={c.is_active ? 'Hide category' : ''}
        busy={busy}
        busyLabel="Hiding…"
        onCancel={onCancel}
        onConfirm={() => onHide(c)}
      />
    );
  return (
    <ConfirmDialog
      open
      title={`Delete ${c.name}?`}
      body="This permanently removes the category. This can't be undone."
      confirmLabel="Delete category"
      danger
      busy={busy}
      busyLabel="Deleting…"
      onCancel={onCancel}
      onConfirm={() => onDelete(c)}
    />
  );
};

const CategoryPanel: React.FC<{
  category: ManagementCategory | null;
  nextOrder: number;
  onClose: () => void;
  onSaved: () => void;
  onDelete: (c: ManagementCategory) => void;
}> = ({ category, nextOrder, onClose, onSaved, onDelete }) => {
  const editing = category !== null;
  const initial = useMemo(
    () => ({
      name: category?.name ?? '',
      slug: category?.id ?? '',
      description: category?.description ?? '',
      image: category?.image ?? '',
      benefits: (category?.benefits ?? []).join('\n'),
    }),
    [category],
  );
  const [form, setForm] = useState(initial);
  const [slugTouched, setSlugTouched] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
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
    if (!form.name.trim()) found.name = 'Enter a category name.';
    if (!editing && !SLUG_PATTERN.test(form.slug))
      found.slug = 'Use 2–80 lowercase letters, numbers or hyphens, starting with a letter.';
    if (!form.description.trim()) found.description = 'Enter a short description for the category card.';
    if (!form.image.trim()) found.image = 'Add an image. It appears on the category card.';
    setErrors(found);
    setFormError('');
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      const body = {
        name: form.name.trim(),
        description: form.description.trim(),
        image: form.image.trim(),
        benefits: form.benefits.split('\n').map((value) => value.trim()).filter(Boolean),
      };
      if (editing) {
        await saveManagementCategory(category.id, {
          ...body,
          displayOrder: category.display_order,
          active: category.is_active,
        });
        toast('Changes saved');
      } else {
        await createManagementCategory({ id: form.slug, ...body, displayOrder: nextOrder, active: true });
        toast(`${body.name} created`);
      }
      release();
      onSaved();
    } catch (err) {
      if (err instanceof ApiError && err.fields) {
        const mapped: Record<string, string> = {};
        for (const [k, v] of Object.entries(err.fields)) mapped[k === 'id' ? 'slug' : k] = v;
        setErrors(mapped);
      }
      setFormError(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <SidePanel
      open
      title={editing ? 'Edit category' : 'New category'}
      description={editing ? category.name : 'Customers see the name, description and image on the home page.'}
      onClose={close}
      footer={
        <>
          {editing ? (
            <button type="button" onClick={() => onDelete(category)} className={`${dangerTextButton} mr-auto`}>
              Delete category
            </button>
          ) : (
            <span className="mr-auto" />
          )}
          <button type="button" onClick={close} className={secondaryButton}>
            Cancel
          </button>
          <button type="submit" form="category-form" disabled={busy || uploading} className={primaryButton}>
            {busy ? 'Saving…' : editing ? 'Save changes' : 'Create category'}
          </button>
        </>
      }
    >
      <form id="category-form" noValidate onSubmit={(e) => void submit(e)} className="space-y-5">
        {formError ? (
          <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">
            {formError}
          </p>
        ) : null}
        <Field label="Name" htmlFor="category-name" error={errors.name}>
          <input
            id="category-name"
            value={form.name}
            aria-invalid={Boolean(errors.name)}
            placeholder="e.g. Cleaning"
            onChange={(e) =>
              set({
                name: e.target.value,
                ...(!editing && !slugTouched ? { slug: slugify(e.target.value, '-') } : {}),
              })
            }
            className={inputClass}
          />
        </Field>
        <WebAddressField
          id="category-slug"
          prefix="/categories/"
          value={form.slug}
          locked={editing}
          error={errors.slug}
          hint="Filled in from the name. You can change it now, but not after the category is created."
          onChange={(v) => {
            setSlugTouched(true);
            set({ slug: v.toLowerCase() });
          }}
        />
        <Field
          label="Description"
          htmlFor="category-description"
          error={errors.description}
          hint="One or two sentences shown on the category card."
        >
          <textarea
            id="category-description"
            rows={3}
            value={form.description}
            aria-invalid={Boolean(errors.description)}
            onChange={(e) => set({ description: e.target.value })}
            className={textareaClass}
          />
        </Field>
        <Field label="Category benefits" htmlFor="category-benefits" optional hint="One verified customer benefit or need per line. These appear on the category page.">
          <textarea id="category-benefits" rows={4} value={form.benefits} onChange={(e) => set({ benefits: e.target.value })} className={textareaClass} />
        </Field>
        <ImageUploadField
          label="Image"
          value={form.image}
          onChange={(image) => set({ image })}
          onBusyChange={setUploading}
          error={errors.image}
          hint="Used as the category page banner and card image. Landscape photo works best. JPEG, PNG or WebP."
        />
        {editing ? <AmharicPreview name={category.name_am} description={category.description_am} /> : null}
      </form>
    </SidePanel>
  );
};
