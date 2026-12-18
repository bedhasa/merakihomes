import React, { useEffect, useMemo, useState } from 'react';
import { Plus, Search } from 'lucide-react';
import {
  ApiError,
  createManagementService,
  getManagementCategories,
  getManagementServices,
  ManagementCategory,
  ManagementService,
  saveManagementService,
} from '@shared/api';
import {
  EmptyState,
  errorText,
  formatMoney,
  controlClass,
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
  Thumb,
  toast,
  useUnsavedChanges,
} from './catalogue/kit';
import { emptyServiceForm, ServiceFields, ServiceForm, validateService } from './catalogue/ServiceFields';
import { useServiceActions } from './catalogue/useServiceActions';

export const priceLabel = (s: Pick<ManagementService, 'pricing_type' | 'base_price' | 'currency' | 'unit'>) =>
  s.pricing_type === 'fixed' ? `From ${formatMoney(s.base_price, s.currency)} / ${s.unit}` : 'Quote after review';

export const ServicesWorkspace: React.FC<{ navigate: (to: string) => void }> = ({ navigate }) => {
  const [services, setServices] = useState<ManagementService[]>([]);
  const [categories, setCategories] = useState<ManagementCategory[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [loadError, setLoadError] = useState('');
  const [query, setQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState(
    () => new URLSearchParams(location.search).get('category') || '',
  );
  const [creating, setCreating] = useState(false);
  const [reordering, setReordering] = useState(false);

  const load = () =>
    Promise.all([getManagementServices(), getManagementCategories()])
      .then(([list, cats]) => {
        setServices(list);
        setCategories(cats);
        setStatus('ready');
      })
      .catch((e) => {
        setLoadError(errorText(e));
        setStatus('error');
      });
  useEffect(() => {
    void load();
  }, []);

  const changeFilter = (value: string) => {
    setCategoryFilter(value);
    history.replaceState({}, '', value ? `/services?category=${encodeURIComponent(value)}` : '/services');
  };

  const open = (s: ManagementService, tab?: string) =>
    navigate(`/services/${encodeURIComponent(s.id)}${tab ? `?tab=${tab}` : ''}`);
  const actions = useServiceActions({
    onChanged: () => void load(),
    onAddPackage: (s) => open(s, 'packages'),
  });

  const needle = query.trim().toLowerCase();
  const groups = useMemo(
    () =>
      categories
        .filter((c) => !categoryFilter || c.id === categoryFilter)
        .map((c) => ({
          category: c,
          items: services.filter(
            (s) =>
              s.category_id === c.id &&
              (!needle || `${s.name} ${s.name_am || ''} ${s.description} ${s.id}`.toLowerCase().includes(needle)),
          ),
        }))
        .filter((g) => g.items.length > 0 || (!needle && categoryFilter === g.category.id)),
    [categories, services, categoryFilter, needle],
  );

  const move = async (items: ManagementService[], index: number, direction: -1 | 1) => {
    const next = [...items];
    const [item] = next.splice(index, 1);
    next.splice(index + direction, 0, item);
    const renumbered = next.map((s, i) => ({ ...s, display_order: i + 1 }));
    const changed = renumbered.filter((s) => items.find((r) => r.id === s.id)?.display_order !== s.display_order);
    setServices((prev) => prev.map((s) => renumbered.find((r) => r.id === s.id) || s));
    setReordering(true);
    try {
      for (const s of changed) await saveManagementService(s);
    } catch (e) {
      toast(errorText(e), 'error');
      await load();
    } finally {
      setReordering(false);
    }
  };

  const newButton = (
    <button type="button" onClick={() => setCreating(true)} className={primaryButton}>
      <Plus size={16} aria-hidden />
      New service
    </button>
  );

  let body: React.ReactNode;
  if (status === 'loading') body = <ListSkeleton rows={4} />;
  else if (status === 'error') body = <LoadError message={loadError} onRetry={() => void load()} />;
  else if (!categories.length)
    body = (
      <EmptyState
        title="Create a category first"
        body="Every service belongs to a category, such as Cleaning or Childcare. Create one, then come back to add services."
        action={
          <button type="button" onClick={() => navigate('/categories')} className={primaryButton}>
            Go to categories
          </button>
        }
      />
    );
  else if (!services.length)
    body = (
      <EmptyState
        title="No services yet"
        body="Add the first service customers can book. You'll add its packages and prices next."
        action={newButton}
      />
    );
  else
    body = (
      <>
        <div className="mb-5 flex flex-wrap gap-3">
          <div className="relative w-full max-w-sm">
            <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden />
            <label htmlFor="service-search" className="sr-only">
              Search services
            </label>
            <input
              id="service-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search services"
              className={`${controlClass} w-full pl-9`}
            />
          </div>
          <label htmlFor="service-category-filter" className="sr-only">
            Filter by category
          </label>
          <select
            id="service-category-filter"
            value={categoryFilter}
            onChange={(e) => changeFilter(e.target.value)}
            className={`${controlClass} min-w-[200px]`}
          >
            <option value="">All categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
        {!groups.length ? (
          <EmptyState
            title={needle ? `No services match “${query.trim()}”` : 'No services in this category'}
            body={needle ? 'Check the spelling or search in all categories.' : 'Add a service to this category.'}
            action={
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  changeFilter('');
                }}
                className={secondaryButton}
              >
                Show all services
              </button>
            }
          />
        ) : (
          <div className="space-y-8">
            {groups.map(({ category, items }) => (
              <section key={category.id} aria-labelledby={`group-${category.id}`}>
                <div className="mb-2.5 flex flex-wrap items-center gap-x-3 gap-y-1">
                  <h2 id={`group-${category.id}`} className="text-base font-bold text-[#142B4A]">
                    {category.name}
                  </h2>
                  <span className="text-sm text-slate-500">{plural(items.length, 'service')}</span>
                  {!category.is_active ? (
                    <span className="text-xs text-amber-700">
                      Category is hidden, so none of these services are shown to customers.
                    </span>
                  ) : null}
                </div>
                {items.length ? (
                  <div className="rounded-xl border border-slate-200 bg-white">
                    <ul className="divide-y divide-slate-100">
                      {items.map((s, index) => {
                        const packages = s.package_count ?? 0;
                        return (
                          <li
                            key={s.id}
                            className="grid grid-cols-[28px_minmax(0,1fr)_36px] items-center gap-3 px-4 py-3 transition hover:bg-slate-50/70 lg:grid-cols-[28px_minmax(0,1fr)_200px_190px_96px_36px]"
                          >
                            <ReorderButtons
                              name={s.name}
                              canUp={index > 0 && !needle}
                              canDown={index < items.length - 1 && !needle}
                              disabled={reordering}
                              onMove={(d) => void move(items, index, d)}
                            />
                            <button
                              type="button"
                              onClick={() => open(s)}
                              className="flex min-w-0 items-center gap-3 rounded-lg text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#142B4A]/30"
                            >
                              <Thumb src={s.image} name={s.name} />
                              <span className="min-w-0">
                                <span className="block truncate font-semibold text-[#142B4A]">{s.name}</span>
                                <span className="block truncate text-xs text-slate-500">
                                  {s.name_am || 'Amharic translation pending'}
                                </span>
                                <span className="mt-1 flex flex-wrap items-center gap-2 lg:hidden">
                                  <StatusBadge visible={s.is_active} />
                                  <span className="text-xs text-slate-500">{priceLabel(s)}</span>
                                </span>
                              </span>
                            </button>
                            <span className="hidden text-sm text-slate-700 lg:block">{priceLabel(s)}</span>
                            <span className="hidden text-sm lg:block">
                              {packages ? (
                                <span className="text-slate-700">{plural(packages, 'package')}</span>
                              ) : (
                                <span className="text-amber-700">No packages: can&apos;t be booked</span>
                              )}
                            </span>
                            <span className="hidden lg:block">
                              <StatusBadge visible={s.is_active} />
                            </span>
                            <RowMenu
                              label={`Actions for ${s.name}`}
                              items={[
                                { label: 'Edit', onSelect: () => open(s) },
                                { label: 'Manage packages', onSelect: () => open(s, 'packages') },
                                s.is_active
                                  ? { label: 'Hide from customers', onSelect: () => actions.setVisible(s, false) }
                                  : { label: 'Show to customers', onSelect: () => actions.setVisible(s, true) },
                                { label: 'Delete', danger: true, onSelect: () => actions.requestDelete(s) },
                              ]}
                            />
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                ) : (
                  <p className="rounded-xl border border-dashed border-slate-300 bg-white px-4 py-6 text-center text-sm text-slate-500">
                    No services in {category.name} yet.
                  </p>
                )}
              </section>
            ))}
          </div>
        )}
      </>
    );

  return (
    <>
      <PageHeader
        title="Services"
        description="Each service belongs to a category and has packages that customers choose when they book."
        action={status === 'ready' && categories.length && services.length ? newButton : undefined}
      />
      {body}
      {creating ? (
        <NewServicePanel
          categories={categories}
          defaultCategoryId={categoryFilter}
          nextOrderFor={(categoryId) =>
            services.filter((s) => s.category_id === categoryId).reduce((m, s) => Math.max(m, s.display_order), 0) + 1
          }
          onClose={() => setCreating(false)}
          onCreated={(id) => {
            setCreating(false);
            navigate(`/services/${encodeURIComponent(id)}?tab=packages`);
          }}
        />
      ) : null}
      {actions.dialog}
    </>
  );
};

const NewServicePanel: React.FC<{
  categories: ManagementCategory[];
  defaultCategoryId: string;
  nextOrderFor: (categoryId: string) => number;
  onClose: () => void;
  onCreated: (id: string) => void;
}> = ({ categories, defaultCategoryId, nextOrderFor, onClose, onCreated }) => {
  const initial = useMemo(() => emptyServiceForm(defaultCategoryId), [defaultCategoryId]);
  const [form, setForm] = useState<ServiceForm>(initial);
  const [slugTouched, setSlugTouched] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const dirty = JSON.stringify(form) !== JSON.stringify(initial);
  const release = useUnsavedChanges(dirty);

  const change = (patch: Partial<ServiceForm>) => {
    setForm((f) => ({ ...f, ...patch }));
    setErrors((prev) => {
      const next = { ...prev };
      Object.keys(patch).forEach((k) => delete next[k]);
      return next;
    });
  };
  const close = () => {
    if (dirty && !window.confirm('Discard this new service?')) return;
    onClose();
  };
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const found = validateService(form, true);
    setErrors(found);
    setFormError('');
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      await createManagementService({
        id: form.slug,
        categoryId: form.categoryId,
        displayOrder: nextOrderFor(form.categoryId),
        name: form.name.trim(),
        description: form.description.trim(),
        detailDescription: form.detailDescription.trim(),
        suitableFor: form.suitableFor.trim(),
        requirements: form.requirements.trim(),
        exclusions: form.exclusions.trim(),
        pricingType: form.pricingType,
        basePrice: form.pricingType === 'fixed' ? Number(form.price) : 0,
        currency: 'ETB',
        unit: form.unit.trim(),
        durationMinutes: Number(form.duration),
        image: form.image.trim(),
        // New services start hidden; the service page guides adding a package before showing it.
        active: false,
      });
      toast(`${form.name.trim()} created. Add a package so customers can book it.`);
      release();
      onCreated(form.slug);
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
      title="New service"
      description="Start with the basics. You'll add packages and booking questions on the next screen."
      onClose={close}
      footer={
        <>
          <span className="mr-auto text-xs text-slate-500">Created as hidden until it has a package.</span>
          <button type="button" onClick={close} className={secondaryButton}>
            Cancel
          </button>
          <button type="submit" form="new-service-form" disabled={busy || uploading} className={primaryButton}>
            {busy ? 'Creating…' : 'Create service'}
          </button>
        </>
      }
    >
      <form id="new-service-form" noValidate onSubmit={(e) => void submit(e)}>
        {formError ? (
          <p role="alert" className="mb-5 rounded-lg bg-red-50 p-3 text-sm text-red-800">
            {formError}
          </p>
        ) : null}
        <ServiceFields
          form={form}
          errors={errors}
          categories={categories}
          creating
          slugTouched={slugTouched}
          onSlugTouched={() => setSlugTouched(true)}
          onChange={change}
          onUploading={setUploading}
        />
      </form>
    </SidePanel>
  );
};
