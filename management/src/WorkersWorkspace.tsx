import React, { useEffect, useMemo, useState } from 'react';
import { Plus, Search } from 'lucide-react';
import {
  createManagementWorker,
  getManagementServices,
  getManagementWorker,
  getManagementWorkers,
  ManagementService,
  ManagementWorker,
  saveManagementWorker,
  saveWorkerProfile,
} from '@shared/api';
import { ConfirmDialog } from './ConfirmDialog';
import {
  controlClass,
  EmptyState,
  errorText,
  Field,
  inputClass,
  ListSkeleton,
  LoadError,
  PageHeader,
  primaryButton,
  RowMenu,
  secondaryButton,
  SidePanel,
  Thumb,
  toast,
  useUnsavedChanges,
} from './catalogue/kit';
import { WorkerStatusBadge } from './workers/WorkerStatusBadge';
import {
  adultCutoff,
  apiFieldErrors,
  emptyNewWorker,
  isDirty,
  joinNames,
  NewWorkerForm,
  validateNewWorker,
} from './workers/workerForm';
import { checksText, WORKER_STATE_LABELS, WorkerState, workerStateOf } from './workers/workerLabels';
import { focusFirstError, FormError } from './workers/workerUi';

const STATE_FILTERS = Object.entries(WORKER_STATE_LABELS) as Array<[WorkerState, string]>;

/** Suspending and reactivating go through the legacy PATCH, which wants the whole record, so read it first. */
async function changeOperationalState(w: ManagementWorker, suspend: boolean) {
  const { worker, services } = await getManagementWorker(w.id);
  const eligible = worker.eligibility === 'eligible';
  await saveManagementWorker(w.id, {
    name: worker.name,
    serviceArea: worker.serviceArea || '',
    photoUrl: worker.photoUrl || '',
    baseRate: worker.baseRate,
    currency: worker.currency === 'USD' ? 'USD' : 'ETB',
    status: suspend ? 'suspended' : eligible ? 'active' : 'unavailable',
    // A worker suspended through eligibility alone would stay blocked after reactivation, so send them back to review.
    eligibility: !suspend && ['suspended', 'restricted'].includes(worker.eligibility) ? 'pending_review' : worker.eligibility,
    serviceIds: services.map((s) => s.id),
  });
}

export const WorkersWorkspace: React.FC<{ navigate: (to: string) => void }> = ({ navigate }) => {
  const [rows, setRows] = useState<ManagementWorker[]>([]);
  const [services, setServices] = useState<ManagementService[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [loadError, setLoadError] = useState('');
  const [query, setQuery] = useState('');
  const [stateFilter, setStateFilter] = useState('');
  const [serviceFilter, setServiceFilter] = useState('');
  const [creating, setCreating] = useState(false);
  const [suspending, setSuspending] = useState<ManagementWorker | null>(null);
  const [working, setWorking] = useState(false);

  const load = () =>
    Promise.all([getManagementWorkers(), getManagementServices()])
      .then(([workers, catalogue]) => {
        setRows(workers);
        setServices(catalogue);
        setStatus('ready');
      })
      .catch((e) => {
        setLoadError(errorText(e));
        setStatus('error');
      });
  useEffect(() => {
    void load();
  }, []);

  const open = (w: ManagementWorker, tab?: string) =>
    navigate(`/workers/${encodeURIComponent(w.id)}${tab ? `?tab=${tab}` : ''}`);

  const view = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return rows
      .map((w) => ({ w, state: workerStateOf(w) }))
      .filter(
        ({ w, state }) =>
          (!stateFilter || state === stateFilter) &&
          (!serviceFilter || w.skills.includes(serviceFilter)) &&
          (!needle || `${w.name} ${w.phone || ''} ${w.workerCode || ''} ${w.skills.join(' ')}`.toLowerCase().includes(needle)),
      );
  }, [rows, query, stateFilter, serviceFilter]);

  const setSuspended = async (w: ManagementWorker, suspend: boolean) => {
    setWorking(true);
    try {
      await changeOperationalState(w, suspend);
      toast(suspend ? `${w.name} suspended` : `${w.name} reactivated`);
      setSuspending(null);
      await load();
    } catch (e) {
      toast(errorText(e), 'error');
    } finally {
      setWorking(false);
    }
  };

  const addButton = (
    <button type="button" onClick={() => setCreating(true)} className={primaryButton}>
      <Plus size={16} aria-hidden />
      Add worker
    </button>
  );

  let body: React.ReactNode;
  if (status === 'loading') body = <ListSkeleton rows={4} />;
  else if (status === 'error') body = <LoadError message={loadError} onRetry={() => void load()} />;
  else if (!rows.length)
    body = (
      <EmptyState
        title="No workers yet"
        body="Add the first worker. You'll record their identity and checks next, and make them bookable when everything is verified."
        action={addButton}
      />
    );
  else
    body = (
      <>
        <div className="mb-5 flex flex-wrap gap-3">
          <div className="relative w-full max-w-sm">
            <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden />
            <label htmlFor="worker-search" className="sr-only">
              Search workers
            </label>
            <input
              id="worker-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search name, phone or code"
              className={`${controlClass} w-full pl-9`}
            />
          </div>
          <label htmlFor="worker-state-filter" className="sr-only">
            Filter by status
          </label>
          <select
            id="worker-state-filter"
            value={stateFilter}
            onChange={(e) => setStateFilter(e.target.value)}
            className={`${controlClass} min-w-[160px]`}
          >
            <option value="">All statuses</option>
            {STATE_FILTERS.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
          <label htmlFor="worker-service-filter" className="sr-only">
            Filter by service
          </label>
          <select
            id="worker-service-filter"
            value={serviceFilter}
            onChange={(e) => setServiceFilter(e.target.value)}
            className={`${controlClass} min-w-[180px]`}
          >
            <option value="">All services</option>
            {services.map((s) => (
              <option key={s.id} value={s.name}>
                {s.name}
              </option>
            ))}
          </select>
        </div>
        {!view.length ? (
          <EmptyState
            title="No workers match"
            body="Check the spelling or clear the filters."
            action={
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setStateFilter('');
                  setServiceFilter('');
                }}
                className={secondaryButton}
              >
                Clear filters
              </button>
            }
          />
        ) : (
          <div className="rounded-xl border border-slate-200 bg-white">
            <div className="hidden grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_140px_minmax(0,1.2fr)_36px] items-center gap-4 border-b border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-500 lg:grid">
              <span>Worker</span>
              <span>Services</span>
              <span>Status</span>
              <span>Checks</span>
              <span />
            </div>
            <ul className="divide-y divide-slate-100">
              {view.map(({ w, state }) => {
                const checks = checksText(w, state);
                const needsAttention = w.warnings.length > 0;
                return (
                  <li
                    key={w.id}
                    className="grid grid-cols-[minmax(0,1fr)_36px] items-center gap-x-4 gap-y-1 px-4 py-3 transition hover:bg-slate-50/70 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_140px_minmax(0,1.2fr)_36px]"
                  >
                    <button
                      type="button"
                      onClick={() => open(w)}
                      className="flex min-w-0 items-center gap-3 rounded-lg text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#142B4A]/30"
                    >
                      <Thumb src={w.photoUrl || undefined} name={w.name} />
                      <span className="min-w-0">
                        <span className="block truncate font-semibold text-[#142B4A]">{w.name}</span>
                        <span className="block truncate font-mono text-[11px] text-slate-500">{w.workerCode || 'No code'}</span>
                        <span className="mt-1 flex flex-wrap items-center gap-2 lg:hidden">
                          <WorkerStatusBadge state={state} />
                        </span>
                      </span>
                    </button>
                    <span className="hidden text-sm text-slate-700 lg:block">{w.skills.join(', ') || 'No services'}</span>
                    <span className="hidden lg:block">
                      <WorkerStatusBadge state={state} />
                    </span>
                    <span
                      className={`col-span-2 row-start-2 text-xs lg:col-span-1 lg:row-start-auto lg:text-sm ${needsAttention ? 'text-amber-800' : 'text-slate-500'}`}
                    >
                      {checks}
                    </span>
                    <div className="col-start-2 row-start-1 lg:col-start-auto lg:row-start-auto">
                      <RowMenu
                        label={`Actions for ${w.name}`}
                        items={[
                          { label: 'Edit', onSelect: () => open(w) },
                          state === 'suspended'
                            ? { label: 'Reactivate', onSelect: () => void setSuspended(w, false) }
                            : { label: 'Suspend', danger: true, onSelect: () => setSuspending(w) },
                        ]}
                      />
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </>
    );

  return (
    <>
      <PageHeader
        title="Workers"
        description="The people who come to clients' homes. A worker can be booked only after their Fayda ID is verified, their police clearance is approved and current, and consent is recorded."
        action={status === 'ready' && rows.length ? addButton : undefined}
      />
      {body}
      {creating ? (
        <NewWorkerPanel
          services={services}
          onClose={() => setCreating(false)}
          onCreated={(id) => {
            setCreating(false);
            navigate(`/workers/${encodeURIComponent(id)}?tab=identity`);
          }}
        />
      ) : null}
      <ConfirmDialog
        open={suspending !== null}
        title={`Suspend ${suspending?.name ?? 'this worker'}?`}
        body={
          <>
            <p>They stop being offered for new bookings straight away. Their profile and booking history are kept, and you can reactivate them later.</p>
            {suspending && (suspending.activeAssignments ?? 0) > 0 ? (
              <p className="mt-2">
                They have {suspending.activeAssignments} active {suspending.activeAssignments === 1 ? 'assignment' : 'assignments'}, which stay in place until Operations reassigns them.
              </p>
            ) : null}
          </>
        }
        confirmLabel="Suspend worker"
        danger
        busy={working}
        busyLabel="Suspending…"
        onCancel={() => setSuspending(null)}
        onConfirm={() => suspending && void setSuspended(suspending, true)}
      />
    </>
  );
};

const NEW_FIELD_ORDER = ['firstName', 'fathersName', 'grandfathersName', 'gender', 'dateOfBirth', 'phone'];

const NewWorkerPanel: React.FC<{
  services: ManagementService[];
  onClose: () => void;
  onCreated: (id: string) => void;
}> = ({ services, onClose, onCreated }) => {
  const [initial] = useState(emptyNewWorker);
  const [form, setForm] = useState<NewWorkerForm>(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);
  const dirty = isDirty(form, initial);
  const release = useUnsavedChanges(dirty);

  const change = (patch: Partial<NewWorkerForm>) => {
    setForm((f) => ({ ...f, ...patch }));
    setErrors((prev) => {
      const next = { ...prev };
      Object.keys(patch).forEach((k) => delete next[k]);
      return next;
    });
  };
  const close = () => {
    if (dirty && !window.confirm('Discard this new worker?')) return;
    onClose();
  };
  const field = (key: 'firstName' | 'fathersName' | 'grandfathersName' | 'dateOfBirth' | 'phone') => ({
    id: `new-worker-${key}`,
    value: form[key],
    'aria-invalid': Boolean(errors[key]),
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => change({ [key]: e.target.value } as Partial<NewWorkerForm>),
    className: inputClass,
  });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const found = validateNewWorker(form);
    setErrors(found);
    setFormError('');
    if (Object.keys(found).length) {
      focusFirstError(found, NEW_FIELD_ORDER, 'new-worker');
      return;
    }
    setBusy(true);
    let id: string;
    try {
      id = await createManagementWorker({
        name: joinNames(form.firstName, form.fathersName, form.grandfathersName),
        serviceArea: '',
        photoUrl: '',
        baseRate: null,
        currency: 'ETB',
        status: 'unavailable',
        eligibility: 'pending_review',
        serviceIds: form.serviceIds,
      });
    } catch (err) {
      setFormError(errorText(err));
      setBusy(false);
      return;
    }
    try {
      await saveWorkerProfile(id, {
        firstName: form.firstName.trim(),
        fathersName: form.fathersName.trim(),
        grandfathersName: form.grandfathersName.trim(),
        gender: form.gender || null,
        dateOfBirth: form.dateOfBirth || null,
        phone: form.phone.trim(),
      });
      toast('Worker added');
    } catch (err) {
      // The worker exists already, so carry on to their page and say what still needs filling in.
      const detail = Object.values(apiFieldErrors(err))[0] || errorText(err);
      toast(`Worker added, but some details were not saved: ${detail}`, 'error');
    }
    release();
    setBusy(false);
    onCreated(id);
  };

  return (
    <SidePanel
      open
      title="Add worker"
      description="Start with the basics. You'll add the address, Fayda ID and checks on the next screen."
      onClose={close}
      footer={
        <>
          <span className="mr-auto text-xs text-slate-500">Starts as pending review.</span>
          <button type="button" onClick={close} className={secondaryButton}>
            Cancel
          </button>
          <button type="submit" form="new-worker-form" disabled={busy} className={primaryButton}>
            {busy ? 'Adding…' : 'Add worker'}
          </button>
        </>
      }
    >
      <form id="new-worker-form" noValidate onSubmit={(e) => void submit(e)} className="space-y-5">
        <FormError message={formError} />
        <Field label="First name" htmlFor="new-worker-firstName" error={errors.firstName}>
          <input {...field('firstName')} autoComplete="off" />
        </Field>
        <Field label="Father's name" htmlFor="new-worker-fathersName" error={errors.fathersName}>
          <input {...field('fathersName')} autoComplete="off" />
        </Field>
        <Field label="Grandfather's name" htmlFor="new-worker-grandfathersName" error={errors.grandfathersName} optional>
          <input {...field('grandfathersName')} autoComplete="off" />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Gender" htmlFor="new-worker-gender" optional>
            <select
              id="new-worker-gender"
              value={form.gender}
              onChange={(e) => change({ gender: e.target.value as NewWorkerForm['gender'] })}
              className={inputClass}
            >
              <option value="">Not set</option>
              <option value="female">Female</option>
              <option value="male">Male</option>
            </select>
          </Field>
          <Field label="Date of birth" htmlFor="new-worker-dateOfBirth" error={errors.dateOfBirth} optional hint="Must be 18 or older.">
            <input {...field('dateOfBirth')} type="date" max={adultCutoff()} />
          </Field>
        </div>
        <Field label="Phone" htmlFor="new-worker-phone" error={errors.phone} optional>
          <input {...field('phone')} type="tel" autoComplete="off" placeholder="0911 000 000" />
        </Field>
        <fieldset>
          <legend className="text-[13px] font-semibold text-slate-800">Services</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {services.map((s) => (
              <label
                key={s.id}
                className="flex min-h-10 items-center gap-2 rounded-lg border border-slate-300 px-3 text-sm text-slate-700"
              >
                <input
                  type="checkbox"
                  checked={form.serviceIds.includes(s.id)}
                  onChange={(e) =>
                    change({
                      serviceIds: e.target.checked ? [...form.serviceIds, s.id] : form.serviceIds.filter((id) => id !== s.id),
                    })
                  }
                  className="h-4 w-4 accent-[#142B4A]"
                />
                {s.name}
              </label>
            ))}
          </div>
        </fieldset>
      </form>
    </SidePanel>
  );
};
