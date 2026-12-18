import React, { useEffect, useMemo, useState } from 'react';
import { ChevronLeft } from 'lucide-react';
import {
  ApiError,
  getManagementCategories,
  getManagementServices,
  ManagementCategory,
  ManagementService,
  saveManagementService,
} from '@shared/api';
import {
  AmharicPreview,
  EmptyState,
  errorText,
  ListSkeleton,
  LoadError,
  primaryButton,
  RowMenu,
  SaveBar,
  secondaryButton,
  StatusBadge,
  Thumb,
  toast,
  useUnsavedChanges,
} from './catalogue/kit';
import { ServiceFields, serviceFormOf, ServiceForm, validateService } from './catalogue/ServiceFields';
import { useServiceActions } from './catalogue/useServiceActions';
import { ServicePackages } from './ServicePackageEditor';
import { ServiceQuestions } from './ServiceQuestionsEditor';
import { priceLabel } from './ServicesWorkspace';

type Tab = 'details' | 'packages' | 'questions';
const TABS: Array<[Tab, string]> = [
  ['details', 'Details'],
  ['packages', 'Packages'],
  ['questions', 'Booking questions'],
];
const tabFromUrl = (): Tab => {
  const t = new URLSearchParams(location.search).get('tab');
  return t === 'packages' || t === 'questions' ? t : 'details';
};

export const ServiceEditorPage: React.FC<{ serviceId: string; navigate: (to: string) => void }> = ({
  serviceId,
  navigate,
}) => {
  const [service, setService] = useState<ManagementService | null>(null);
  const [categories, setCategories] = useState<ManagementCategory[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'missing' | 'error'>('loading');
  const [loadError, setLoadError] = useState('');
  const [tab, setTab] = useState<Tab>(tabFromUrl);
  const [questionCount, setQuestionCount] = useState<number | null>(null);

  const load = () =>
    Promise.all([getManagementServices(), getManagementCategories()])
      .then(([list, cats]) => {
        const found = list.find((s) => s.id === serviceId) || null;
        setService(found);
        setCategories(cats);
        setStatus(found ? 'ready' : 'missing');
      })
      .catch((e) => {
        setLoadError(errorText(e));
        setStatus('error');
      });
  useEffect(() => {
    void load();
  }, [serviceId]);

  const selectTab = (next: Tab) => {
    setTab(next);
    history.replaceState({}, '', `/services/${encodeURIComponent(serviceId)}${next === 'details' ? '' : `?tab=${next}`}`);
  };
  const actions = useServiceActions({
    onChanged: () => void load(),
    onDeleted: () => navigate('/services'),
    onAddPackage: () => selectTab('packages'),
  });

  const back = (
    <button
      type="button"
      onClick={() => navigate('/services')}
      className="mb-4 inline-flex items-center gap-1 rounded text-sm font-medium text-slate-600 hover:text-[#142B4A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#142B4A]/30"
    >
      <ChevronLeft size={16} aria-hidden />
      Services
    </button>
  );

  if (status === 'loading')
    return (
      <>
        {back}
        <ListSkeleton rows={2} />
      </>
    );
  if (status === 'error')
    return (
      <>
        {back}
        <LoadError message={loadError} onRetry={() => void load()} />
      </>
    );
  if (status === 'missing' || !service)
    return (
      <>
        {back}
        <EmptyState
          title="Service not found"
          body="It may have been deleted, or the link is wrong."
          action={
            <button type="button" onClick={() => navigate('/services')} className={primaryButton}>
              Back to services
            </button>
          }
        />
      </>
    );

  const category = categories.find((c) => c.id === service.category_id);
  const packages = service.package_count ?? 0;

  return (
    <>
      {back}
      <div className="mb-5 flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 items-center gap-4">
          <Thumb src={service.image} name={service.name} size="lg" />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-[24px] font-bold text-[#142B4A]">{service.name}</h1>
              <StatusBadge visible={service.is_active} />
            </div>
            <p className="mt-1 flex flex-wrap gap-x-4 gap-y-0.5 text-sm text-slate-500">
              <span>{category ? category.name : 'No category'}</span>
              <span>{priceLabel(service)}</span>
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {service.is_active ? (
            <button
              type="button"
              disabled={actions.busy}
              onClick={() => actions.setVisible(service, false)}
              className={secondaryButton}
            >
              Hide from customers
            </button>
          ) : (
            <button
              type="button"
              disabled={actions.busy}
              onClick={() => actions.setVisible(service, true)}
              className={primaryButton}
            >
              Show to customers
            </button>
          )}
          <RowMenu
            label={`More actions for ${service.name}`}
            items={[{ label: 'Delete service', danger: true, onSelect: () => actions.requestDelete(service) }]}
          />
        </div>
      </div>

      {!service.is_active ? (
        <div className="mb-5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          {packages === 0
            ? 'This service is hidden from customers. Add at least one package, then show it.'
            : 'This service is hidden from customers. Show it when you are ready to take bookings.'}
        </div>
      ) : category && !category.is_active ? (
        <div className="mb-5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          The {category.name} category is hidden, so customers can&apos;t see this service until it&apos;s shown.
        </div>
      ) : null}

      <div role="tablist" aria-label="Service sections" className="mb-6 flex gap-1 overflow-x-auto border-b border-slate-200">
        {TABS.map(([key, label]) => {
          const count = key === 'packages' ? packages : key === 'questions' ? questionCount : null;
          return (
            <button
              key={key}
              type="button"
              role="tab"
              id={`tab-${key}`}
              aria-selected={tab === key}
              aria-controls={`panel-${key}`}
              onClick={() => selectTab(key)}
              className={`-mb-px shrink-0 whitespace-nowrap border-b-2 px-4 py-2.5 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#142B4A]/30 ${tab === key ? 'border-[#142B4A] text-[#142B4A]' : 'border-transparent text-slate-500 hover:text-slate-800'}`}
            >
              {label}
              {count !== null ? (
                <span className="ml-2 rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">{count}</span>
              ) : null}
            </button>
          );
        })}
      </div>

      {/* All tabs stay mounted so unsaved edits survive switching tabs. */}
      <div role="tabpanel" id="panel-details" aria-labelledby="tab-details" hidden={tab !== 'details'}>
        <DetailsTab
          service={service}
          categories={categories}
          onSaved={(saved) => setService((prev) => (prev ? { ...prev, ...saved } : prev))}
        />
      </div>
      <div role="tabpanel" id="panel-packages" aria-labelledby="tab-packages" hidden={tab !== 'packages'}>
        <ServicePackages
          serviceId={service.id}
          serviceName={service.name}
          onVisibleCountChange={(n) =>
            setService((prev) => (prev && prev.package_count !== n ? { ...prev, package_count: n } : prev))
          }
        />
      </div>
      <div role="tabpanel" id="panel-questions" aria-labelledby="tab-questions" hidden={tab !== 'questions'}>
        <ServiceQuestions serviceId={service.id} onCountChange={setQuestionCount} />
      </div>
      {actions.dialog}
    </>
  );
};

const DetailsTab: React.FC<{
  service: ManagementService;
  categories: ManagementCategory[];
  onSaved: (saved: ManagementService) => void;
}> = ({ service, categories, onSaved }) => {
  // Reset only when the saved text fields change, not when visibility or package counts change.
  const initialKey = JSON.stringify(serviceFormOf(service));
  const initial = useMemo<ServiceForm>(() => JSON.parse(initialKey), [initialKey]);
  const [form, setForm] = useState<ServiceForm>(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  useEffect(() => setForm(initial), [initial]);
  const dirty = JSON.stringify(form) !== initialKey;
  useUnsavedChanges(dirty);

  const change = (patch: Partial<ServiceForm>) => {
    setForm((f) => ({ ...f, ...patch }));
    setErrors((prev) => {
      const next = { ...prev };
      Object.keys(patch).forEach((k) => delete next[k]);
      return next;
    });
  };
  const save = async () => {
    const found = validateService(form, false);
    setErrors(found);
    setFormError('');
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      const saved = await saveManagementService({
        ...service,
        name: form.name.trim(),
        description: form.description.trim(),
        detail_description: form.detailDescription.trim(),
        suitable_for: form.suitableFor.trim(),
        requirements: form.requirements.trim(),
        exclusions: form.exclusions.trim(),
        category_id: form.categoryId,
        image: form.image.trim(),
        pricing_type: form.pricingType,
        base_price: form.pricingType === 'fixed' ? Number(form.price) : 0,
        unit: form.unit.trim(),
        estimated_duration_minutes: Number(form.duration),
      });
      onSaved(saved);
      toast('Changes saved');
    } catch (e) {
      if (e instanceof ApiError && e.fields) setErrors(e.fields);
      setFormError(errorText(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
        className="rounded-xl border border-slate-200 bg-white p-6"
      >
        {formError ? (
          <p role="alert" className="mb-5 rounded-lg bg-red-50 p-3 text-sm text-red-800">
            {formError}
          </p>
        ) : null}
        <ServiceFields
          form={form}
          errors={errors}
          categories={categories}
          creating={false}
          onChange={change}
          onUploading={setUploading}
        />
      </form>
      <aside className="space-y-4">
        <AmharicPreview name={service.name_am} description={service.description_am} />
      </aside>
      <div className="lg:col-span-2">
        <SaveBar visible={dirty} busy={busy || uploading} onDiscard={() => setForm(initial)} onSave={() => void save()} />
      </div>
    </div>
  );
};
