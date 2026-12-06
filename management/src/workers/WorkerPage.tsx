import React, { useEffect, useState } from 'react';
import { Check, ChevronLeft, X } from 'lucide-react';
import {
  ApiError,
  getManagementServices,
  getManagementWorker,
  getWorkerProfile,
  ManagementService,
  markWorkerBookable,
  WorkerChecklist,
  WorkerProfileDetail,
} from '@shared/api';
import {
  EmptyState,
  errorText,
  ListSkeleton,
  LoadError,
  primaryButton,
  Thumb,
  toast,
} from '../catalogue/kit';
import { BookingsTab } from './BookingsTab';
import { DocumentsTab } from './DocumentsTab';
import { GuarantorTab } from './GuarantorTab';
import { IdentityTab } from './IdentityTab';
import { ProfileTab } from './ProfileTab';
import { WorkerStatusBadge } from './WorkerStatusBadge';
import { WorkHistoryTab } from './WorkHistoryTab';
import { daysUntil, formatDate, workerStateOf } from './workerLabels';

type Tab = 'profile' | 'identity' | 'guarantor' | 'history' | 'documents' | 'bookings';
const TABS: Array<[Tab, string]> = [
  ['profile', 'Profile'],
  ['identity', 'Identity'],
  ['guarantor', 'Guarantor'],
  ['history', 'Work history'],
  ['documents', 'Documents'],
  ['bookings', 'Bookings'],
];
const isTab = (v: string | null): v is Tab => TABS.some(([key]) => key === v);
const tabFromUrl = (): Tab => {
  const t = new URLSearchParams(location.search).get('tab');
  return isTab(t) ? t : 'profile';
};

type Mgmt = Awaited<ReturnType<typeof getManagementWorker>>;
type ChecklistItem = { key: string; label: string; done: boolean; tab: Tab };

function checklistItems(c: WorkerChecklist): ChecklistItem[] {
  const police =
    c.policeClearance === 'valid'
      ? `Police clearance${c.policeExpiresOn ? `: expires ${formatDate(c.policeExpiresOn)}` : ''}`
      : `Police clearance: ${c.policeClearance === 'pending' ? 'awaiting review' : c.policeClearance}`;
  return [
    { key: 'adult', label: 'Date of birth (18+)', done: c.adult, tab: 'identity' },
    { key: 'consent', label: 'Consent recorded', done: c.consent, tab: 'identity' },
    { key: 'faydaNumber', label: 'Fayda number', done: c.faydaNumber, tab: 'identity' },
    { key: 'faydaVerified', label: 'Fayda verified', done: c.faydaVerified, tab: 'identity' },
    { key: 'police', label: police, done: c.policeClearance === 'valid', tab: 'documents' },
    { key: 'services', label: 'Verified service', done: c.services, tab: 'profile' },
  ];
}

export const WorkerPage: React.FC<{ workerId: string; navigate: (to: string) => void }> = ({ workerId, navigate }) => {
  const [detail, setDetail] = useState<WorkerProfileDetail | null>(null);
  const [mgmt, setMgmt] = useState<Mgmt | null>(null);
  const [services, setServices] = useState<ManagementService[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'missing' | 'error'>('loading');
  const [loadError, setLoadError] = useState('');
  const [tab, setTab] = useState<Tab>(tabFromUrl);
  const [making, setMaking] = useState(false);
  const [notReady, setNotReady] = useState<{ message: string; items: string[] } | null>(null);

  const fetchWorker = async () => {
    const [d, m] = await Promise.all([getWorkerProfile(workerId), getManagementWorker(workerId)]);
    setDetail(d);
    setMgmt(m);
  };
  const load = () => {
    setStatus('loading');
    return Promise.all([fetchWorker(), getManagementServices().then(setServices)])
      .then(() => setStatus('ready'))
      .catch((e) => {
        if (e instanceof ApiError && e.status === 404) setStatus('missing');
        else {
          setLoadError(errorText(e));
          setStatus('error');
        }
      });
  };
  useEffect(() => {
    void load();
  }, [workerId]);

  /** Re-reads the worker after a save. Never throws: the tab that saved has already told the person. */
  const refresh = async (clearReasons = true) => {
    try {
      await fetchWorker();
      if (clearReasons) setNotReady(null);
    } catch (e) {
      toast(errorText(e), 'error');
    }
  };

  const selectTab = (next: Tab) => {
    setTab(next);
    history.replaceState({}, '', `/workers/${encodeURIComponent(workerId)}?tab=${next}`);
  };

  const makeBookable = async () => {
    setMaking(true);
    setNotReady(null);
    try {
      await markWorkerBookable(workerId);
      toast('Worker is now bookable');
      await refresh();
    } catch (e) {
      if (e instanceof ApiError && e.code === 'WORKER_NOT_READY')
        setNotReady({ message: e.message, items: Object.values(e.fields ?? {}) });
      else if (e instanceof ApiError && e.code === 'WORKER_SUSPENDED') setNotReady({ message: e.message, items: [] });
      else toast(errorText(e), 'error');
      // Keep the reasons on screen: the re-read only updates the checklist.
      await refresh(false);
    } finally {
      setMaking(false);
    }
  };

  const back = (
    <button
      type="button"
      onClick={() => navigate('/workers')}
      className="mb-4 inline-flex items-center gap-1 rounded text-sm font-medium text-slate-600 hover:text-[#142B4A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#142B4A]/30"
    >
      <ChevronLeft size={16} aria-hidden />
      Workers
    </button>
  );

  if (status === 'loading' && !detail)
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
  if (status === 'missing' || !detail || !mgmt)
    return (
      <>
        {back}
        <EmptyState
          title="Worker not found"
          body="They may have been removed, or the link is wrong."
          action={
            <button type="button" onClick={() => navigate('/workers')} className={primaryButton}>
              Back to workers
            </button>
          }
        />
      </>
    );

  const { profile, checklist } = detail;
  const items = checklistItems(checklist);
  const complete = items.every((i) => i.done);
  const state = workerStateOf({ status: profile.status, eligibility: profile.eligibility, bookable: detail.bookable });
  const displayName = profile.fullName || mgmt.worker.name;
  const expiresIn = checklist.policeExpiresOn ? daysUntil(checklist.policeExpiresOn) : null;

  return (
    <>
      {back}
      <div className="mb-5 flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 items-center gap-4">
          <Thumb src={profile.photoUrl || undefined} name={displayName} size="lg" />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <h1 className="break-words text-[24px] font-bold leading-tight text-[#142B4A]">{displayName}</h1>
              <WorkerStatusBadge state={state} />
            </div>
            <p className="mt-1 font-mono text-xs text-slate-500">{profile.workerCode || 'No code yet'}</p>
          </div>
        </div>
        <button
          type="button"
          disabled={!complete || making || detail.bookable}
          onClick={() => void makeBookable()}
          className={primaryButton}
        >
          {making ? 'Working…' : detail.bookable ? 'Bookable' : 'Make bookable'}
        </button>
      </div>

      <section aria-label="Checklist" className="mb-6 rounded-xl border border-slate-200 bg-white p-4">
        <p className="text-sm font-semibold text-slate-800">
          {detail.bookable
            ? 'Every check is complete. Clients can be matched with this worker.'
            : complete
              ? 'Every check is complete. You can make this worker bookable.'
              : 'Finish these before this worker can be made bookable.'}
        </p>
        <ul className="mt-3 flex flex-wrap gap-2">
          {items.map((item) => (
            <li key={item.key}>
              <button
                type="button"
                onClick={() => selectTab(item.tab)}
                className={`inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#142B4A]/30 ${item.done ? 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100' : 'border-red-200 bg-red-50 text-red-800 hover:bg-red-100'}`}
              >
                {item.done ? <Check size={14} aria-hidden /> : <X size={14} aria-hidden />}
                <span className="sr-only">{item.done ? 'Done: ' : 'Missing: '}</span>
                {item.label}
              </button>
            </li>
          ))}
        </ul>
        {checklist.workingHours === false ? (
          <p className="mt-3 text-xs font-medium text-amber-800">
            Working hours not set. This worker can still be made bookable, but cannot be assigned to a booking until their working
            hours are added.
          </p>
        ) : null}
        {expiresIn !== null && checklist.policeClearance === 'valid' && expiresIn <= 30 ? (
          <p className="mt-3 text-xs font-medium text-amber-800">
            Police clearance expires in {expiresIn} {expiresIn === 1 ? 'day' : 'days'}. The worker stops being bookable when it
            expires.
          </p>
        ) : null}
        {notReady ? (
          <div role="alert" className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-800">
            <p>{notReady.message}</p>
            {notReady.items.length ? (
              <ul className="mt-1 list-disc pl-5">
                {notReady.items.map((m) => (
                  <li key={m}>{m}</li>
                ))}
              </ul>
            ) : null}
          </div>
        ) : null}
      </section>

      <div role="tablist" aria-label="Worker sections" className="mb-6 flex gap-1 overflow-x-auto border-b border-slate-200">
        {TABS.map(([key, label]) => (
          <button
            key={key}
            type="button"
            role="tab"
            id={`worker-tab-${key}`}
            aria-selected={tab === key}
            aria-controls={`worker-panel-${key}`}
            onClick={() => selectTab(key)}
            className={`-mb-px shrink-0 whitespace-nowrap border-b-2 px-4 py-2.5 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#142B4A]/30 ${tab === key ? 'border-[#142B4A] text-[#142B4A]' : 'border-transparent text-slate-500 hover:text-slate-800'}`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* All tabs stay mounted so unsaved edits survive switching tabs. */}
      <div role="tabpanel" id="worker-panel-profile" aria-labelledby="worker-tab-profile" hidden={tab !== 'profile'}>
        <ProfileTab
          workerId={workerId}
          detail={detail}
          worker={mgmt.worker}
          serviceIds={mgmt.services.map((s) => s.id)}
          services={services}
          onChanged={() => refresh()}
        />
      </div>
      <div role="tabpanel" id="worker-panel-identity" aria-labelledby="worker-tab-identity" hidden={tab !== 'identity'}>
        <IdentityTab workerId={workerId} detail={detail} signInPhone={mgmt.worker.phone ?? null} onChanged={() => refresh()} />
      </div>
      <div role="tabpanel" id="worker-panel-guarantor" aria-labelledby="worker-tab-guarantor" hidden={tab !== 'guarantor'}>
        <GuarantorTab
          workerId={workerId}
          detail={detail}
          onOpenDocuments={() => selectTab('documents')}
          onChanged={() => refresh()}
        />
      </div>
      <div role="tabpanel" id="worker-panel-history" aria-labelledby="worker-tab-history" hidden={tab !== 'history'}>
        <WorkHistoryTab workerId={workerId} detail={detail} onChanged={() => refresh()} />
      </div>
      <div role="tabpanel" id="worker-panel-documents" aria-labelledby="worker-tab-documents" hidden={tab !== 'documents'}>
        <DocumentsTab workerId={workerId} detail={detail} onChanged={() => refresh()} />
      </div>
      <div role="tabpanel" id="worker-panel-bookings" aria-labelledby="worker-tab-bookings" hidden={tab !== 'bookings'}>
        <BookingsTab history={mgmt.history} worker={mgmt.worker} />
      </div>
    </>
  );
};
