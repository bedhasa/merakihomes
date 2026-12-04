import React, { useEffect, useState } from 'react';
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

const errorText = (e: unknown) => (e instanceof ApiError ? e.message : 'The API could not be reached.');

const CATEGORY_ID_PATTERN = /^[a-z][a-z0-9-]{1,79}$/;
const ID_MESSAGE = 'Enter an ID using lowercase letters, numbers and -';

const toOrder = (value: string) => {
  const n = Math.trunc(Number(value));
  return Number.isFinite(n) && n >= 0 ? n : 0;
};

export const CategoriesWorkspace: React.FC = () => {
  const [rows, setRows] = useState<ManagementCategory[]>([]);
  // Last-loaded server state. The header Active toggle saves from this, never from unsaved panel edits.
  const [savedRows, setSavedRows] = useState<ManagementCategory[]>([]);
  const [busy, setBusy] = useState(true);
  const [savingId, setSavingId] = useState('');
  // Id of the category whose edit panel has an image upload in flight (only one panel is open at a time).
  const [uploadingId, setUploadingId] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);
  const [toDelete, setToDelete] = useState<ManagementCategory | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const load = () => {
    setBusy(true);
    setError('');
    getManagementCategories()
      .then((list) => {
        setRows(list);
        setSavedRows(list);
      })
      .catch((e) => setError(errorText(e)))
      .finally(() => setBusy(false));
  };
  useEffect(load, []);
  const update = (id: string, patch: Partial<ManagementCategory>) =>
    setRows((prev) => prev.map((c) => (c.id === id ? { ...c, ...patch } : c)));
  const persist = async (c: ManagementCategory, active: boolean): Promise<ManagementCategory | null> => {
    if (!c.name.trim()) {
      setError('Enter a category name.');
      return null;
    }
    if (!c.image.trim()) {
      setError('Add a category image.');
      return null;
    }
    setSavingId(c.id);
    setError('');
    setNotice('');
    try {
      const saved = await saveManagementCategory(c.id, {
        name: c.name.trim(),
        description: c.description,
        image: c.image.trim(),
        displayOrder: Math.max(0, Math.trunc(Number(c.display_order)) || 0),
        active,
      });
      setNotice(`${c.name} saved. Website and mobile catalogue now use this category.`);
      return saved;
    } catch (e) {
      setError(errorText(e));
      return null;
    } finally {
      setSavingId('');
    }
  };
  // Panel Save: saves the edited draft (the Active state always comes from the header toggle).
  const save = async (c: ManagementCategory) => {
    const saved = await persist(c, savedRows.find((r) => r.id === c.id)?.is_active ?? c.is_active);
    if (saved) load();
  };
  // Header toggle: sends only the Active change on top of the last-loaded server row.
  const toggleActive = async (id: string, active: boolean) => {
    const base = savedRows.find((r) => r.id === id);
    if (!base) return;
    const saved = await persist(base, active);
    if (!saved) return;
    const patch = { is_active: saved.is_active ?? active };
    setSavedRows((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)));
    update(id, patch);
  };
  const confirmDelete = async () => {
    if (!toDelete) return;
    setDeleting(true);
    setDeleteError('');
    try {
      await deleteManagementCategory(toDelete.id);
      setNotice(`${toDelete.name} deleted.`);
      setToDelete(null);
      load();
    } catch (e) {
      setDeleteError(errorText(e));
    } finally {
      setDeleting(false);
    }
  };
  return (
    <>
      <div className="mb-6">
        <p className="text-[10px] font-bold uppercase tracking-[.16em] text-[#8C6A2F]">Catalogue</p>
        <h1 className="mt-1 text-[26px] font-bold text-[#142B4A]">Categories</h1>
        <p className="mt-1.5 text-sm text-slate-500">
          Group services into categories. Customers browse categories first, then pick a service inside one.
        </p>
      </div>
      {error && (
        <p role="alert" className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-800">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="mb-4 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-900">
          {notice}
        </p>
      )}
      <CreateCategoryForm onCreated={load} />
      <div className="space-y-4">
        {rows.map((c) => (
          <article key={c.id} className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
            <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
              <div className="flex min-w-0 items-center gap-3">
                {c.image ? (
                  <img src={c.image} alt="" className="h-12 w-12 rounded-xl object-cover" />
                ) : (
                  <span className="grid h-12 w-12 place-items-center rounded-xl bg-[#E9EFF5] text-xs font-bold text-[#142B4A]">
                    {c.name.slice(0, 1)}
                  </span>
                )}
                <div className="min-w-0">
                  <h2 className="truncate font-bold text-[#142B4A]">{c.name}</h2>
                  <p className="text-xs text-slate-500">
                    {c.name_am ? c.name_am : <span className="italic">Amharic pending</span>}
                  </p>
                  <p className="text-xs text-slate-500">
                    {c.service_count ?? 0} {(c.service_count ?? 0) === 1 ? 'service' : 'services'} · Order{' '}
                    {c.display_order}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <label className="flex items-center gap-2 text-xs font-medium">
                  <input
                    type="checkbox"
                    checked={c.is_active}
                    disabled={savingId === c.id}
                    onChange={(e) => void toggleActive(c.id, e.target.checked)}
                  />
                  Active
                </label>
                <button
                  type="button"
                  onClick={() => setOpenId(openId === c.id ? null : c.id)}
                  className="min-h-10 rounded-lg border border-slate-200 px-3 text-xs font-semibold text-[#8C6A2F]"
                >
                  {openId === c.id ? 'Hide' : 'Edit'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDeleteError('');
                    setToDelete(c);
                  }}
                  className="min-h-10 rounded-lg border border-red-200 px-3 text-xs font-semibold text-[#B42318]"
                >
                  Delete
                </button>
              </div>
            </div>
            {openId === c.id ? (
              <div className="border-t border-slate-100 p-5">
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="text-xs font-medium">
                    Category name
                    <input
                      value={c.name}
                      onChange={(e) => update(c.id, { name: e.target.value })}
                      className="mt-1 h-10 w-full rounded-lg border px-3 text-sm"
                    />
                  </label>
                  <label className="text-xs font-medium">
                    Category ID
                    <input
                      readOnly
                      value={c.id}
                      className="mt-1 h-10 w-full rounded-lg border bg-slate-50 px-3 text-sm text-slate-500"
                    />
                  </label>
                  <label className="text-xs font-medium sm:col-span-2">
                    Description
                    <textarea
                      rows={2}
                      value={c.description}
                      onChange={(e) => update(c.id, { description: e.target.value })}
                      className="mt-1 w-full rounded-lg border p-3 text-sm"
                    />
                  </label>
                  <div className="text-xs font-medium text-slate-600">
                    Amharic name
                    <p className="mt-1 flex h-10 items-center rounded-lg border bg-slate-50 px-3 text-sm text-slate-500">
                      {c.name_am || 'Amharic pending'}
                    </p>
                  </div>
                  <label className="text-xs font-medium">
                    Display order
                    <input
                      type="number"
                      min="0"
                      step="1"
                      value={c.display_order}
                      onChange={(e) => update(c.id, { display_order: toOrder(e.target.value) })}
                      className="mt-1 h-10 w-full rounded-lg border px-3 text-sm"
                    />
                  </label>
                  <div className="sm:col-span-2">
                    <ImageUploadField
                      label="Category image"
                      value={c.image || ''}
                      onChange={(image) => update(c.id, { image })}
                      onBusyChange={(uploading) => setUploadingId(uploading ? c.id : '')}
                    />
                  </div>
                  <button
                    type="button"
                    disabled={savingId === c.id || uploadingId === c.id}
                    onClick={() => void save(c)}
                    className="min-h-11 rounded-lg bg-[#142B4A] px-4 text-sm font-semibold text-white disabled:opacity-50 sm:col-span-2"
                  >
                    {savingId === c.id ? 'Saving…' : 'Save category'}
                  </button>
                </div>
              </div>
            ) : null}
          </article>
        ))}
        {!busy && !rows.length && (
          <p className="rounded-xl border bg-white p-8 text-center text-sm text-slate-500">
            No categories yet. Add one above, then create services inside it.
          </p>
        )}
      </div>
      <ConfirmDialog
        open={toDelete !== null}
        title="Delete category?"
        body={
          toDelete
            ? `Delete ${toDelete.name}? This cannot be undone. A category that still has services cannot be deleted.`
            : ''
        }
        confirmLabel="Delete category"
        danger
        busy={deleting}
        onCancel={() => setToDelete(null)}
        onConfirm={() => void confirmDelete()}
      >
        {deleteError && (
          <p role="alert" className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-800">
            {deleteError}
          </p>
        )}
      </ConfirmDialog>
    </>
  );
};

const CreateCategoryForm: React.FC<{ onCreated: () => void }> = ({ onCreated }) => {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [id, setId] = useState('');
  const [idTouched, setIdTouched] = useState(false);
  const [image, setImage] = useState('');
  const [displayOrder, setDisplayOrder] = useState('0');
  const [active, setActive] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  return (
    <div className="mb-5 rounded-2xl border border-slate-200 bg-white">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between px-5 py-4 text-left"
      >
        <span className="font-bold text-[#142B4A]">Add a category</span>
        <span className="text-xs font-semibold text-[#8C6A2F]">{open ? 'Hide' : 'Open'}</span>
      </button>
      {open ? (
        <form
          className="border-t border-slate-100 p-5"
          onSubmit={async (e) => {
            e.preventDefault();
            setError('');
            if (!CATEGORY_ID_PATTERN.test(id)) {
              setError(ID_MESSAGE);
              return;
            }
            if (!image.trim()) {
              setError('Add a category image.');
              return;
            }
            setBusy(true);
            try {
              await createManagementCategory({
                id,
                name: name.trim(),
                description,
                image: image.trim(),
                displayOrder: toOrder(displayOrder),
                active,
              });
              setName('');
              setId('');
              setIdTouched(false);
              setDescription('');
              setImage('');
              setDisplayOrder('0');
              setActive(true);
              setOpen(false);
              onCreated();
            } catch (err) {
              setError(errorText(err));
            } finally {
              setBusy(false);
            }
          }}
        >
          {error && (
            <p role="alert" className="mb-3 text-xs text-red-800">
              {error}
            </p>
          )}
          <div className="grid gap-3 md:grid-cols-2">
            <label className="text-xs font-medium">
              Category name
              <input
                required
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (!idTouched) setId(slugify(e.target.value, '-'));
                }}
                className="mt-1 h-10 w-full rounded-lg border px-3 text-sm"
              />
            </label>
            <label className="text-xs font-medium">
              Category ID
              <input
                value={id}
                onChange={(e) => {
                  setIdTouched(true);
                  setId(e.target.value);
                }}
                className="mt-1 h-10 w-full rounded-lg border px-3 text-sm"
              />
            </label>
            <label className="text-xs font-medium md:col-span-2">
              Description
              <textarea
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="mt-1 min-h-20 w-full rounded-lg border p-3 text-sm"
              />
            </label>
            <div className="md:col-span-2">
              <ImageUploadField
                label="Category image"
                value={image}
                onChange={setImage}
                onBusyChange={setUploading}
              />
            </div>
            <label className="text-xs font-medium">
              Display order
              <input
                type="number"
                min="0"
                step="1"
                value={displayOrder}
                onChange={(e) => setDisplayOrder(e.target.value)}
                className="mt-1 h-10 w-full rounded-lg border px-3 text-sm"
              />
            </label>
            <label className="flex items-center gap-2 text-sm md:mt-5">
              <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} />
              Shown on website and mobile
            </label>
            <button
              disabled={busy || uploading}
              className="min-h-11 rounded-lg bg-[#142B4A] text-sm font-semibold text-white disabled:opacity-50 md:col-span-2"
            >
              {busy ? 'Saving…' : 'Create category'}
            </button>
          </div>
        </form>
      ) : null}
    </div>
  );
};
