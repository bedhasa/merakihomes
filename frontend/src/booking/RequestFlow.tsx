import React, { useEffect, useMemo, useRef, useState } from 'react';
import { MotionConfig, motion, useReducedMotion } from 'motion/react';
import { BadgeCheck, Check, MessageCircle, ShieldCheck } from 'lucide-react';
import { openAssistant } from '../assistant/openAssistant';
import { useLocale, useTranslations } from 'next-intl';
import { usePathname } from 'next/navigation';
import { Booking, CatalogueService, ServicePackage, ServiceQuestion } from '@shared/types';
import {
  ApiError,
  BookingRequestPayload,
  CustomerAccount,
  DemoPaymentReceipt,
  EligibleWorker,
  getCustomerAccount,
  getCustomerAddresses,
  createCustomerAddress,
  getEligibleWorkers,
  getPublicConfig,
  getServiceDetails,
  CustomerAddress,
} from '@shared/api';
import { firstIncompleteStep, isAnswerableQuestion, stepIssues, type BookingStep, type StepValues } from './request';
import { addressForApi, type ValidationKey } from './validation';
import { isFutureVisit } from './dateSlots';
import { DRAFT_KEY, dropMissingService, parseDraft, restoreDraft, serializeDraft, stepFromSearch } from './draft';
import type { AddressValue } from './LocationPicker';
import { DemoPaymentStep, DemoReceipt } from './DemoPaymentStep';
import { BookingProgressBar } from './BookingProgressBar';
import { BookingConfirmation } from './BookingConfirmation';
import { MobileSummaryBar, SummaryPanel, type ActionProps, type SummaryData } from './BookingSummary';
import { useVisitLabel } from './DateTimePicker';
import { ServiceStep } from './steps/ServiceStep';
import { WhenWhereStep } from './steps/WhenWhereStep';
import { ProfessionalStep, type ProfessionalChoice } from './steps/ProfessionalStep';
import { ReviewStep, type ReviewRow } from './steps/ReviewStep';
import { useApiErrorMessage } from './useApiErrorMessage';
import { translateDynamic } from './translateDynamic';
import { useFormatters } from '../i18n/useFormatters';
import { useRouter } from '../i18n/navigation';
import { localizeHref } from '../i18n/path';
import type { UiLocale } from '../../../shared/locales/config';

type Props = {
  services: CatalogueService[];
  servicesState: 'loading' | 'ready' | 'error';
  presetServiceId?: string | null;
  presetPackageId?: string | null;
  /** `?category=` from a category page: the tab step 1 opens on. */
  presetCategoryId?: string | null;
  /** Pricing selection from the public pricing page; stored with the request scope for staff review. */
  presetRequestDetails?: string | null;
  onSubmit: (payload: BookingRequestPayload, key: string) => Promise<Booking>;
  onViewBookings: () => void;
  onBack: () => void;
};
// Area names are submitted in English; this maps them to translated labels under booking.areas.
const areaKeys: Record<string, string> = {
  'Bole Atlas': 'boleAtlas',
  Kazanchis: 'kazanchis',
  'Old Airport': 'oldAirport',
  'Sarbet / Bisrate Gabriel': 'sarbet',
  'CMC / Summit': 'cmcSummit',
  'Gerji / Imperial': 'gerjiImperial',
  'Nifas Silk': 'nifasSilk',
  'Mexico / Lideta': 'mexicoLideta',
};

const readStoredDraft = () => {
  try {
    return parseDraft(window.sessionStorage.getItem(DRAFT_KEY));
  } catch {
    return null;
  }
};

const isBookingPath = (pathname: string) => /\/booking\/?$/.test(pathname);

/**
 * The booking page's address for a step. The path comes from the locale, not from `window.location`:
 * after an in-app link the address bar can still show the previous page for a moment, and building on it
 * would put `?step=` on the home page's address (a reload or a language switch then lands on the home page).
 */
function stepUrl(step: BookingStep, locale: UiLocale): URL {
  const here = new URL(window.location.href);
  const url = new URL(localizeHref('/booking', locale), here.origin);
  if (isBookingPath(here.pathname)) url.search = here.search;
  url.searchParams.set('step', String(step));
  return url;
}

/** Writes `?step=` into the address bar: a new history entry per step, so the browser's Back moves between steps. */
function writeStep(step: BookingStep, locale: UiLocale, mode: 'push' | 'replace', from?: BookingStep) {
  const url = stepUrl(step, locale);
  // Plain data without Next.js's own keys: Next copies its router state in and keeps its URL in sync.
  const data = { bookingStep: step, bookingFrom: from ?? null };
  if (mode === 'push') window.history.pushState(data, '', url);
  else window.history.replaceState(data, '', url);
}

export const RequestFlow: React.FC<Props> = ({
  services,
  servicesState,
  presetServiceId,
  presetPackageId,
  presetCategoryId,
  presetRequestDetails,
  onSubmit,
  onViewBookings,
  onBack,
}) => {
  const t = useTranslations('booking'),
    errorMessage = useApiErrorMessage();
  const router = useRouter();
  const locale = useLocale() as UiLocale;
  // The address the router has committed to. Changes once an in-app move to /booking has finished.
  const committedPath = usePathname();
  const reduceMotion = useReducedMotion();
  const { formatFromPrice, formatMoney } = useFormatters();
  const visitLabel = useVisitLabel();
  const areaLabel = (area: string) => translateDynamic(t, `areas.${areaKeys[area]}`, area);

  // The draft from this tab's sessionStorage, merged with the link the customer came in on. Client only (ssr: false).
  const [initial] = useState(() => {
    const draft = restoreDraft(readStoredDraft(), { presetServiceId, presetPackageId, presetCategoryId, now: new Date() });
    return { draft, requestedStep: presetServiceId || presetCategoryId ? 1 : (stepFromSearch(window.location.search) ?? draft.step) };
  });
  const d = initial.draft;
  const urlPackage = useRef(presetPackageId || '');

  const [step, setStep] = useState<BookingStep>(1),
    [serviceId, setServiceId] = useState(d.serviceId),
    [packageId, setPackageId] = useState(d.packageId),
    [packageOptions, setPackageOptions] = useState<ServicePackage[]>([]),
    [questions, setQuestions] = useState<ServiceQuestion[]>([]),
    [packageState, setPackageState] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle'),
    [packageRetry, setPackageRetry] = useState(0),
    [packageError, setPackageError] = useState(''),
    [details, setDetails] = useState(d.details),
    [answers, setAnswers] = useState<Record<string, string>>(d.answers),
    [place, setPlace] = useState<AddressValue>({
      landmark: d.landmark,
      area: d.area,
      latitude: d.latitude,
      longitude: d.longitude,
      method: d.locationMethod,
    }),
    [visitAt, setVisitAt] = useState(d.visitAt),
    [name, setName] = useState(d.name),
    [phone, setPhone] = useState(d.phone),
    [email, setEmail] = useState(d.email),
    [account, setAccount] = useState<CustomerAccount | null>(null),
    [contactFieldsOpen, setContactFieldsOpen] = useState(false),
    [sendError, setSendError] = useState(''),
    [waitShown, setWaitShown] = useState(false),
    [errors, setErrors] = useState<Record<string, ValidationKey>>({}),
    [submitted, setSubmitted] = useState<Booking | null>(null),
    [submitting, setSubmitting] = useState(false),
    [workers, setWorkers] = useState<EligibleWorker[]>([]),
    [workerState, setWorkerState] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle'),
    [choice, setChoice] = useState<ProfessionalChoice>(d.workerMode),
    [preferredWorkerId, setPreferredWorkerId] = useState(d.preferredWorkerId),
    [paying, setPaying] = useState(false),
    [paymentReceipt, setPaymentReceipt] = useState<DemoPaymentReceipt | null>(null);
  // Demo (simulated) payments are switched off on the live site; default to hidden until the API says otherwise.
  const [demoPayments, setDemoPayments] = useState(false);
  const [savedAddresses, setSavedAddresses] = useState<CustomerAddress[]>([]),
    [selectedAddressId, setSelectedAddressId] = useState(''),
    [signedInCustomer, setSignedInCustomer] = useState(false),
    [newAddressOpen, setNewAddressOpen] = useState(false),
    [newAddressLabel, setNewAddressLabel] = useState('Home'),
    [newAddressSubCity, setNewAddressSubCity] = useState(''),
    [newAddressStreet, setNewAddressStreet] = useState(''),
    [savingAddress, setSavingAddress] = useState(false),
    [addressError, setAddressError] = useState('');
  useEffect(() => {
    let live = true;
    getCustomerAccount().then(async () => {
      if (!live) return;
      setSignedInCustomer(true);
      try {
        const addresses = await getCustomerAddresses();
        if (!live) return;
        setSavedAddresses(addresses);
        const preferred = addresses.find((item) => item.isDefault);
        if (preferred) {
          setSelectedAddressId(preferred.id);
          setPlace((current) => ({
            ...current,
            area: preferred.area,
            landmark: preferred.landmark,
            latitude: preferred.latitude,
            longitude: preferred.longitude,
            method: preferred.latitude === null ? 'manual' : 'map',
          }));
        }
      } catch { /* Keep manual booking available if saved locations cannot load. */ }
    }).catch(() => {});
    return () => { live = false; };
  }, []);
  const chooseSavedAddress = (id: string) => {
    setSelectedAddressId(id);
    const saved = savedAddresses.find((item) => item.id === id);
    if (!saved) return;
    setPlace((current) => ({
      ...current,
      area: saved.area,
      landmark: saved.landmark,
      latitude: saved.latitude,
      longitude: saved.longitude,
      method: saved.latitude === null ? 'manual' : 'map',
    }));
  };
  const saveBookingAddress = async () => {
    if (savingAddress) return;
    setSavingAddress(true); setAddressError('');
    try {
      const created = await createCustomerAddress({ label: newAddressLabel.trim(), city: 'Addis Ababa', subCity: newAddressSubCity.trim(), area: newAddressSubCity.trim(), streetBuilding: newAddressStreet.trim(), landmark: place.landmark.trim(), directions: '', latitude: place.latitude, longitude: place.longitude, isDefault: savedAddresses.length === 0 });
      setSavedAddresses((current) => [created, ...current.map((item) => ({ ...item, isDefault: created.isDefault ? false : item.isDefault }))]);
      setNewAddressOpen(false); chooseSavedAddress(created.id);
    } catch (error) { setAddressError(error instanceof ApiError ? error.message : 'Could not save this location.'); }
    finally { setSavingAddress(false); }
  };
  useEffect(() => {
    let live = true;
    getPublicConfig()
      .then((config) => {
        if (live) setDemoPayments(config.demoPayments === true);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, []);
  // A signed-in customer gets their saved name, phone and email; guests get a 401 and type them in.
  useEffect(() => {
    let live = true;
    getCustomerAccount()
      .then((customer) => {
        if (!live) return;
        setAccount(customer);
        setName((v) => v || customer.name || '');
        setPhone((v) => v || customer.phone || '');
        setEmail((v) => v || customer.email || '');
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, []);

  const submissionKey = useRef(crypto.randomUUID()),
    service = useMemo(() => services.find((s) => s.id === serviceId), [services, serviceId]);
  const selectedPackage = packageOptions.find((p) => p.id === packageId);
  // Without a package the server only sets a starting estimate for fixed-price services; otherwise the price follows scope review.
  const noPackagePrice =
    service?.pricingType === 'fixed' && service.fromPrice
      ? t('package.from', { price: formatFromPrice(service.fromPrice) ?? '' })
      : null;

  // A stored service that has left the catalogue is dropped quietly.
  useEffect(() => {
    if (servicesState !== 'ready' || !serviceId || services.some((s) => s.id === serviceId)) return;
    const dropped = dropMissingService(
      { ...d, serviceId, packageId, answers, details, workerMode: choice, preferredWorkerId },
      services.map((s) => s.id),
    );
    setServiceId(dropped.serviceId);
    setPackageId(dropped.packageId);
    setAnswers(dropped.answers);
    setDetails(dropped.details);
    setChoice(dropped.workerMode);
    setPreferredWorkerId(dropped.preferredWorkerId);
  }, [servicesState, services, serviceId]);

  useEffect(() => {
    if (!serviceId) {
      setPackageOptions([]);
      setQuestions([]);
      setPackageState('idle');
      setPackageError('');
      return;
    }
    if (servicesState !== 'ready' || !services.some((s) => s.id === serviceId)) return;
    let live = true;
    setPackageError('');
    setPackageOptions([]);
    setQuestions([]);
    setPackageState('loading');
    getServiceDetails(serviceId)
      .then((data) => {
        if (!live) return;
        if (data.service.id !== serviceId) throw new Error(t('errors.serviceNotVerified'));
        setPackageOptions(data.packages);
        setQuestions(data.questions);
        setPackageState('ready');
        // A package that no longer exists is dropped. Only one named by the link the customer followed gets a note.
        setPackageId((current) => {
          if (!current || data.packages.some((p) => p.id === current)) return current;
          if (current === urlPackage.current) setPackageError(t('errors.packageRemoved'));
          return '';
        });
      })
      .catch((e) => {
        if (live) {
          setPackageOptions([]);
          setQuestions([]);
          setPackageState('error');
          setPackageError(errorMessage(e, t('errors.verifyFailed')));
        }
      });
    return () => {
      live = false;
    };
  }, [serviceId, servicesState, services, packageRetry]);

  // Who is free at the chosen time, looked up from step 3 on. The API allows each visitor only a few
  // public requests every few minutes (shared with address search and sending), so each answer is kept
  // per service, time and rough location, and moving the pin a few metres doesn't ask again.
  const duration = selectedPackage?.durationMinutes || service?.durationMinutes;
  const nearLat = place.latitude === null ? null : Number(place.latitude.toFixed(3));
  const nearLon = place.longitude === null ? null : Number(place.longitude.toFixed(3));
  const workerCache = useRef(new Map<string, EligibleWorker[]>());
  const needWorkers = step >= 3;
  useEffect(() => {
    if (!needWorkers || !service || !visitAt || !isFutureVisit(visitAt, new Date())) {
      if (!needWorkers) return;
      setWorkers([]);
      setWorkerState('idle');
      return;
    }
    const key = [service.id, visitAt, duration, nearLat, nearLon].join('|');
    const cached = workerCache.current.get(key);
    if (cached) {
      setWorkers(cached);
      setWorkerState('ready');
      return;
    }
    let live = true;
    setWorkerState('loading');
    getEligibleWorkers({
      serviceId: service.id,
      requestedStart: new Date(visitAt).toISOString(),
      durationMinutes: duration ?? service.durationMinutes,
      latitude: place.latitude,
      longitude: place.longitude,
    })
      .then((result) => {
        if (!live) return;
        workerCache.current.set(key, result.workers);
        setWorkers(result.workers);
        setWorkerState('ready');
      })
      .catch(() => {
        if (!live) return;
        setWorkers([]);
        setWorkerState('error');
      });
    return () => {
      live = false;
    };
  }, [needWorkers, service?.id, visitAt, duration, nearLat, nearLon]);

  const freeWorkers = workers.filter((worker) => worker.availability === 'available');
  // "I'll pick" needs someone free. When nobody is, the choice quietly returns to "Choose for me".
  useEffect(() => {
    if (workerState === 'error' || (workerState === 'ready' && freeWorkers.length === 0)) {
      if (choice === 'customer_selected') setChoice('meraki_matched');
    } else if (workerState === 'ready' && preferredWorkerId && !freeWorkers.some((w) => w.id === preferredWorkerId))
      setPreferredWorkerId('');
  }, [workerState, workers]);

  // Everything the step rules look at, from the current state.
  const workerLoading = workerState === 'idle' || workerState === 'loading';
  const values: StepValues = {
    // Until the catalogue arrives a stored service counts as chosen, so a reload doesn't jump back to step 1.
    hasService: servicesState === 'ready' ? Boolean(service) : Boolean(serviceId),
    packageState,
    packageCount: packageOptions.length,
    packageId,
    hasSelectedPackage: Boolean(selectedPackage),
    missingAnswers: questions
      .filter((q) => q.required && isAnswerableQuestion(q) && !(answers[q.key] ?? '').trim())
      .map((q) => ({ key: q.key, choice: q.answerType === 'select' || q.answerType === 'yes_no' })),
    visitAt,
    visitInFuture: isFutureVisit(visitAt, new Date()),
    area: place.area,
    landmark: place.landmark,
    workerMode: choice,
    workerLoading,
    preferredWorkerAvailable: freeWorkers.some((w) => w.id === preferredWorkerId),
    name,
    phone,
    email,
  };
  const issues = ([1, 2, 3, 4] as const).map((s) => stepIssues(s, values));
  const fieldIssues: Record<string, ValidationKey> = {};
  for (const stepResult of issues) for (const issue of stepResult.fields) fieldIssues[issue.field] ??= issue.key;
  const reachable = firstIncompleteStep(values);
  const reachableRef = useRef(reachable);
  reachableRef.current = reachable;

  // A shown error follows the value: it updates or clears as the customer fixes the field.
  const issueSignature = JSON.stringify(fieldIssues);
  useEffect(() => {
    setErrors((prev) => {
      const next: Record<string, ValidationKey> = {};
      let changed = false;
      for (const field of Object.keys(prev)) {
        if (fieldIssues[field]) next[field] = fieldIssues[field];
        if (next[field] !== prev[field]) changed = true;
      }
      return changed ? next : prev;
    });
  }, [issueSignature]);
  // Read through a ref: a field may commit its value in the same blur (the area list does), and the
  // check must see that value, not the one from the render the handler was created in.
  const fieldIssuesRef = useRef(fieldIssues);
  fieldIssuesRef.current = fieldIssues;
  const blur = (field: string) => {
    const key = fieldIssuesRef.current[field];
    if (key) setErrors((prev) => (prev[field] === key ? prev : { ...prev, [field]: key }));
  };
  const errorText = (field: string) => (errors[field] ? t(`validation.${errors[field]}`) : undefined);
  const errorTexts = (fields: string[]) => Object.fromEntries(fields.map((field) => [field, errorText(field)]));

  // Start on the stored step, but never past the first one that still needs something.
  const started = useRef(false);
  const stepRef = useRef(step);
  stepRef.current = step;
  const submittedRef = useRef(submitted);
  submittedRef.current = submitted;
  const addressReady = useRef(false);
  /** The first ?step= of this visit, replacing the entry the router made for /booking. */
  const writeFirstAddress = (first: BookingStep) => {
    addressReady.current = true;
    const url = stepUrl(first, locale);
    // The link's ?service= and ?package= now live in the draft; dropping them keeps a reload from resetting the choice.
    for (const key of ['service', 'package', 'category']) url.searchParams.delete(key);
    window.history.replaceState({ bookingStep: first, bookingFrom: null }, '', url);
  };
  // Set once the customer moves between steps; the first render neither scrolls nor fades.
  const navigated = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const first = Math.min(initial.requestedStep, reachable) as BookingStep;
    setStep(first);
    if (isBookingPath(window.location.pathname)) writeFirstAddress(first);
  }, []);
  // After an in-app link the router may still be moving here. Writing history before it lands cancels
  // that move and strands the address bar on the previous page, so wait for the committed path.
  useEffect(() => {
    if (addressReady.current || submittedRef.current || !isBookingPath(window.location.pathname)) return;
    writeFirstAddress(stepRef.current);
  }, [committedPath]);
  // If something earlier stops being valid (the catalogue changed, a time passed), go back to it.
  useEffect(() => {
    if (!started.current || submitted || step <= reachable) return;
    setStep(reachable);
    writeStep(reachable, locale, 'replace');
  }, [reachable, step, submitted, locale]);

  // Save the draft on every change, for as long as this tab is open.
  useEffect(() => {
    if (submitted || !started.current) return;
    try {
      window.sessionStorage.setItem(
        DRAFT_KEY,
        serializeDraft({
          step,
          categoryId: service?.category.id || d.categoryId,
          serviceId,
          packageId,
          answers,
          details,
          visitAt,
          area: place.area,
          landmark: place.landmark,
          latitude: place.latitude,
          longitude: place.longitude,
          locationMethod: place.method,
          workerMode: choice,
          preferredWorkerId,
          name,
          phone,
          email,
        }),
      );
    } catch {
      // Storage full or blocked (private mode): the form still works, it just won't survive a reload.
    }
  }, [step, serviceId, service, packageId, answers, details, visitAt, place, choice, preferredWorkerId, name, phone, email, submitted]);

  // The browser's Back and Forward move between steps, never past the first one that still needs something.
  useEffect(() => {
    const onPop = () => {
      if (!/\/booking\/?$/.test(window.location.pathname)) return;
      const wanted = stepFromSearch(window.location.search) ?? 1;
      const target = Math.min(wanted, reachableRef.current) as BookingStep;
      navigated.current = true;
      setSendError('');
      setWaitShown(false);
      setStep(target);
      if (target !== wanted) writeStep(target, locale, 'replace');
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  // On a step change, start at the top of the new step and move focus to its heading.
  useEffect(() => {
    if (!navigated.current) return;
    window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
    document.getElementById('booking-step-title')?.focus({ preventScroll: true });
  }, [step]);
  const goTo = (target: BookingStep) => {
    if (target === step) return;
    navigated.current = true;
    setSendError('');
    setWaitShown(false);
    // From here on the address bar shows /booking, even if the router was still finishing the move here.
    // In that case there is no history entry for this step, so our Back must not use the browser's.
    const from = addressReady.current ? step : undefined;
    addressReady.current = true;
    writeStep(target, locale, 'push', from);
    setStep(target);
  };

  /** Moves focus to a field (or the first control in a group) and brings it into view. */
  const focusField = (field: string) => {
    window.setTimeout(() => {
      const hosts = Array.from(document.querySelectorAll<HTMLElement>(`[data-field="${CSS.escape(field)}"]`));
      const host = hosts.find((el) => el.getClientRects().length > 0) ?? hosts[0];
      if (!host) return;
      const target = host.matches('input, select, textarea, button')
        ? host
        : (host.querySelector<HTMLElement>('[data-autofocus]') ??
          host.querySelector<HTMLElement>('select, input:not([type="hidden"]):not(:disabled), textarea, button:not(:disabled)') ??
          host);
      target.focus({ preventScroll: true });
      target.scrollIntoView({ block: 'center', behavior: reduceMotion ? 'auto' : 'smooth' });
    }, 30);
  };

  /** Shows every problem on the step and focuses the first; true when the step is complete. */
  const checkStep = (target: BookingStep) => {
    const { wait, fields } = issues[target - 1];
    if (fields.length) {
      setErrors((prev) => ({ ...prev, ...Object.fromEntries(fields.map((issue) => [issue.field, issue.key])) }));
      if (target === 4 && fields.some((issue) => ['name', 'phone', 'email'].includes(issue.field)))
        setContactFieldsOpen(true);
      focusField(fields[0].field);
      return false;
    }
    if (wait) {
      setWaitShown(true);
      return false;
    }
    return true;
  };
  const next = () => {
    if (checkStep(step) && step < 4) goTo((step + 1) as BookingStep);
  };
  const back = () => {
    if (step === 1) return onBack();
    // Came here with Continue: step back through history, so the browser's Back and ours agree.
    const state = window.history.state as { bookingStep?: number; bookingFrom?: number } | null;
    if (state?.bookingStep === step && state.bookingFrom === step - 1) window.history.back();
    else goTo((step - 1) as BookingStep);
  };

  const submit = async () => {
    for (const target of [1, 2, 3] as const)
      if (issues[target - 1].fields.length) {
        goTo(target);
        window.setTimeout(() => checkStep(target), 60);
        return;
      }
    if (!checkStep(4) || !service) return;
    setSubmitting(true);
    setSendError('');
    // "Choose for me" goes to the matcher; when nobody is free, or the schedule couldn't be read, Operations assigns.
    const workerSelectionMode =
      choice === 'customer_selected'
        ? 'customer_selected'
        : workerState === 'error' || (workerState === 'ready' && freeWorkers.length === 0)
          ? 'operations_review'
          : 'meraki_matched';
    const payload: BookingRequestPayload = {
      serviceId: service.id,
      categoryId: service.category.id,
      bookingType: 'on_demand',
      packageId: selectedPackage?.id,
      expectedPackagePrice: selectedPackage?.basePrice,
      expectedPackageCurrency: selectedPackage?.currency,
      expectedPackageDuration: selectedPackage?.durationMinutes,
      details: [details.trim(), presetRequestDetails?.trim()].filter(Boolean).join('\n\n'),
      serviceAnswers: answers,
      neighborhood: place.area,
      // The API needs an address; the optional landmark is it, or else the area's name.
      address: addressForApi(place.landmark, place.area),
      addressId: selectedAddressId || undefined,
      nearbyLandmark: place.landmark.trim() || undefined,
      latitude: place.latitude,
      longitude: place.longitude,
      locationMethod: place.method,
      // A pin the customer placed or dragged themselves counts as confirmed.
      locationConfirmed: place.method === 'map' && place.latitude !== null,
      requestedStart: new Date(visitAt).toISOString(),
      name: name.trim(),
      phone: phone.trim(),
      email: email.trim() || undefined,
      workerSelectionMode,
      preferredWorkerId: workerSelectionMode === 'customer_selected' ? preferredWorkerId : undefined,
    };
    try {
      const booking = await onSubmit(payload, submissionKey.current);
      try {
        window.sessionStorage.removeItem(DRAFT_KEY);
      } catch {
        // Nothing stored to clear.
      }
      const url = new URL(window.location.href);
      url.searchParams.delete('step');
      window.history.replaceState({}, '', url);
      setSubmitted(booking);
      window.scrollTo({ top: 0, behavior: 'auto' });
    } catch (e) {
      if (e instanceof ApiError && e.status === 409 && payload.packageId) {
        goTo(1);
        setPackageId('');
        setPackageState('loading');
        setPackageError(errorMessage(e, e.message));
        getServiceDetails(service.id)
          .then((data) => {
            setPackageOptions(data.packages);
            setQuestions(data.questions);
            setPackageState('ready');
          })
          .catch(() => {
            setPackageOptions([]);
            setQuestions([]);
            setPackageState('error');
          });
      } else setSendError(errorMessage(e instanceof ApiError ? e : null, t('errors.sendFailed')));
    } finally {
      setSubmitting(false);
    }
  };

  if (submitted && paymentReceipt)
    return (
      <DemoReceipt
        receipt={paymentReceipt}
        onTrack={onViewBookings}
        onBookAnother={() => router.push('/booking')}
      />
    );
  if (submitted && paying && demoPayments)
    return (
      <DemoPaymentStep
        booking={submitted}
        total={selectedPackage?.basePrice || submitted.totalPrice}
        currency={selectedPackage?.currency || 'ETB'}
        phone={phone}
        onReceipt={setPaymentReceipt}
        onSkip={() => setPaying(false)}
      />
    );
  if (submitted)
    return (
      <BookingConfirmation
        booking={submitted}
        serviceName={service?.name || submitted.serviceName}
        whenLabel={visitLabel(visitAt)}
        phone={phone.trim()}
        signedIn={Boolean(account)}
        demoPayments={demoPayments}
        onPayNow={() => {
          setPaying(true);
          window.scrollTo({ top: 0, behavior: 'auto' });
        }}
      />
    );

  const answerDisplay = (q: ServiceQuestion, value: string) =>
    q.answerType === 'yes_no'
      ? value === 'yes'
        ? t('form.yes')
        : value === 'no'
          ? t('form.no')
          : value
      : (q.options.find((opt) => opt.value === value)?.label ?? value);
  const answerLines = questions
    .filter((q) => isAnswerableQuestion(q) && answers[q.key]?.trim())
    .map((q) => `${q.label}: ${answerDisplay(q, answers[q.key])}`);
  // Services without packages take their description in step 1; the others get a notes box on the review step.
  const notesInReview = !(packageState === 'ready' && packageOptions.length === 0);
  const priceLabel = selectedPackage
    ? formatMoney(selectedPackage.basePrice, selectedPackage.currency)
    : (noPackagePrice ?? (service ? t('summary.toBeConfirmed') : null));
  const whenLabel = visitAt ? visitLabel(visitAt) : '';
  // "Area: Bole Atlas", plus the landmark when there is one and it is not just the area's name again.
  const landmarkText = place.landmark.trim();
  const areaText = place.area ? areaLabel(place.area) : '';
  const showLandmark =
    landmarkText && ![place.area, areaText].some((name) => name.toLocaleLowerCase() === landmarkText.toLocaleLowerCase());
  const whereLabel = areaText
    ? showLandmark
      ? t('summary.whereAreaLandmark', { area: areaText, landmark: landmarkText })
      : t('summary.whereArea', { area: areaText })
    : landmarkText;
  const chosenWorker = freeWorkers.find((worker) => worker.id === preferredWorkerId);
  const professionalLabel =
    choice === 'customer_selected'
      ? (chosenWorker?.name ?? t('summary.workerNotPicked'))
      : t('summary.workerMatched');

  const summary: SummaryData = {
    serviceName: service?.name,
    packageName: selectedPackage?.name,
    price: priceLabel,
    rows: [
      ...(whenLabel ? [{ key: 'when', label: t('summary.reviewTime'), value: whenLabel }] : []),
      ...(whereLabel && step >= 2 ? [{ key: 'where', label: t('summary.reviewAddress'), value: whereLabel }] : []),
      ...(step >= 3 ? [{ key: 'pro', label: t('summary.reviewWorker'), value: professionalLabel }] : []),
    ],
  };
  const lines = (items: string[]) =>
    items.map((item, index) => (
      <span key={index} className="block">
        {item}
      </span>
    ));
  const workLines = notesInReview ? answerLines : [...answerLines, details.trim()].filter(Boolean);
  const reviewRows: ReviewRow[] = [
    {
      key: 'service',
      label: t('summary.reviewService'),
      value: lines([service?.name ?? '', selectedPackage?.name || t('summary.quoteBased')]),
      editStep: 1,
    },
    ...(workLines.length
      ? [{ key: 'work', label: t('summary.reviewWork'), value: lines(workLines), editStep: 1 as const }]
      : []),
    { key: 'when', label: t('summary.reviewTime'), value: whenLabel, editStep: 2 },
    { key: 'where', label: t('summary.reviewAddress'), value: whereLabel, editStep: 2 },
    { key: 'pro', label: t('summary.reviewWorker'), value: professionalLabel, editStep: 3 },
    {
      key: 'price',
      label: t('summary.estimatedPrice'),
      value: selectedPackage
        ? formatMoney(selectedPackage.basePrice, selectedPackage.currency)
        : (noPackagePrice ?? t('summary.confirmedAfterScope')),
    },
  ];
  const wait = issues[step - 1].wait;
  const waitText =
    wait === 'verifying'
      ? t('errors.verifying')
      : wait === 'verifyFailed'
        ? packageError || t('errors.verifyFailed')
        : wait === 'workerChecking'
          ? t('errors.workerChecking')
          : '';
  const actions: ActionProps = {
    step,
    onBack: back,
    onNext: next,
    onSubmit: () => void submit(),
    nextDisabled: step === 1 && servicesState !== 'ready',
    submitting,
    status: sendError
      ? { tone: 'error', text: sendError }
      : waitShown && waitText
        ? { tone: 'wait', text: waitText }
        : null,
  };

  return (
    <MotionConfig reducedMotion="user">
      <div id="customer-request" className="min-h-[75vh] bg-[#FBF9F4] px-4 pb-4 pt-5 text-[#102A43] transition-colors dark:bg-[#0b1724] dark:text-white sm:px-6 lg:pb-14 lg:pt-8">
        <div className="mx-auto max-w-7xl">
          <BookingProgressBar currentStep={step} onStepClick={goTo} />
          {presetRequestDetails ? (
            <aside className="mt-4 rounded-2xl border border-[#D4A853]/60 bg-[#F4E9D2]/60 p-4 shadow-sm dark:bg-[#D4A853]/10" aria-label="Selected pricing option">
              <p className="text-xs font-bold uppercase tracking-wide text-[#8C6A2F]">Pricing option selected</p>
              <p className="mt-1 text-sm leading-6 text-[#102A43]">{presetRequestDetails.split('. Starting price')[0]}</p>
              <p className="mt-1 text-xs leading-5 text-slate-600 dark:text-slate-300">The team will review the scope and confirm your final quote before anything is booked.</p>
            </aside>
          ) : null}

          <div className="mt-5 grid items-start gap-6 lg:mt-7 lg:grid-cols-[minmax(0,1fr)_20rem] xl:gap-9">
            <div className="min-w-0">
              <motion.div
                key={step}
                initial={navigated.current ? { opacity: 0 } : false}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.15, ease: 'easeOut' }}
              >
                {step === 1 && (
                  <ServiceStep
                    services={services}
                    servicesState={servicesState}
                    serviceId={serviceId}
                    onServiceChange={(nextServiceId) => {
                      if (nextServiceId !== serviceId) {
                        setAnswers({});
                        setDetails('');
                        setPackageId('');
                        setPackageOptions([]);
                        setPackageState('idle');
                        setPackageError('');
                        setPreferredWorkerId('');
                        setChoice('meraki_matched');
                      }
                      setServiceId(nextServiceId);
                      setSendError('');
                    }}
                    packages={packageOptions}
                    packagesState={packageState}
                    packageId={packageId}
                    onPackageChange={(nextPackageId) => {
                      setPackageId(nextPackageId);
                      setPackageError('');
                      setSendError('');
                    }}
                    packageMessage={packageError}
                    onRetry={() => setPackageRetry((v) => v + 1)}
                    details={details}
                    onDetailsChange={setDetails}
                    questions={questions}
                    answers={answers}
                    onAnswer={(key, value) => setAnswers((a) => ({ ...a, [key]: value }))}
                    onAnswerBlur={(key) => blur(`answer:${key}`)}
                    initialCategoryId={presetCategoryId}
                    errors={errorTexts(['service', 'package', ...questions.map((q) => `answer:${q.key}`)])}
                  />
                )}
                {step === 2 && (
                  <div className="space-y-5">
                    {signedInCustomer && (
                      <section className="rounded-2xl border border-[#e9e4da] bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-[#14283b] sm:p-5" aria-label="Saved locations">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div>
                            <h2 className="font-semibold text-[#102A43] dark:text-white">Saved locations</h2>
                            <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">Choose a saved place or enter a new location below.</p>
                          </div>
                          <button type="button" onClick={() => setNewAddressOpen((open) => !open)} className="min-h-10 rounded-lg border border-slate-300 px-3 text-sm font-semibold">
                            {newAddressOpen ? 'Cancel' : 'Save this location'}
                          </button>
                        </div>
                        {savedAddresses.length > 0 && (
                          <label className="mt-4 block text-sm font-medium text-slate-700">
                            Choose a saved location
                            <select value={selectedAddressId} onChange={(event) => chooseSavedAddress(event.target.value)} className="mt-2 h-11 w-full rounded-lg border border-slate-300 bg-white px-3">
                              <option value="">Enter a location manually</option>
                              {savedAddresses.map((item) => <option key={item.id} value={item.id}>{item.label}{item.isDefault ? ' · Default' : ''} — {[item.streetBuilding, item.area, item.city].filter(Boolean).join(', ')}</option>)}
                            </select>
                          </label>
                        )}
                        {addressError && <p role="alert" className="mt-3 text-sm text-red-700">{addressError}</p>}
                        {newAddressOpen && (
                          <div className="mt-4 grid gap-3 rounded-lg bg-[#FAFAF8] p-4 sm:grid-cols-2">
                            <label className="text-sm font-medium">Location name<input value={newAddressLabel} onChange={(event) => setNewAddressLabel(event.target.value)} className="mt-2 h-11 w-full rounded-lg border border-slate-300 bg-white px-3" placeholder="Home, Office" /></label>
                            <label className="text-sm font-medium">Sub-city<input required value={newAddressSubCity} onChange={(event) => setNewAddressSubCity(event.target.value)} className="mt-2 h-11 w-full rounded-lg border border-slate-300 bg-white px-3" placeholder="For example, Bole" /></label>
                            <label className="text-sm font-medium sm:col-span-2">Street or building <span className="font-normal text-slate-500">(optional)</span><input value={newAddressStreet} onChange={(event) => setNewAddressStreet(event.target.value)} className="mt-2 h-11 w-full rounded-lg border border-slate-300 bg-white px-3" /></label>
                            <button type="button" disabled={savingAddress || !newAddressSubCity.trim()} onClick={() => void saveBookingAddress()} className="min-h-10 justify-self-start rounded-lg bg-[#102A43] px-4 text-sm font-semibold text-white disabled:opacity-60">{savingAddress ? 'Saving…' : 'Save and use location'}</button>
                          </div>
                        )}
                      </section>
                    )}
                    <WhenWhereStep
                      visitAt={visitAt}
                      onVisitAt={setVisitAt}
                      address={place}
                      onAddress={(patch) => {
                        setSelectedAddressId('');
                        setPlace((current) => ({ ...current, ...patch }));
                      }}
                      onLandmarkBlur={() => blur('landmark')}
                      onAreaBlur={() => blur('area')}
                      areaLabel={areaLabel}
                      errors={errorTexts(['visit', 'area', 'landmark'])}
                    />
                  </div>
                )}
                {step === 3 && (
                  <ProfessionalStep
                    workers={workers}
                    workerLoading={workerLoading}
                    workerError={workerState === 'error'}
                    choice={choice}
                    preferredWorkerId={preferredWorkerId}
                    onChoice={setChoice}
                    onChooseWorker={(workerId) => {
                      setChoice('customer_selected');
                      setPreferredWorkerId(workerId);
                    }}
                    onTryAnotherTime={() => goTo(2)}
                    error={errorText('worker')}
                  />
                )}
                {step === 4 && (
                  <ReviewStep
                    account={account}
                    name={name}
                    onName={setName}
                    phone={phone}
                    onPhone={setPhone}
                    email={email}
                    onEmail={setEmail}
                    forceContactFields={contactFieldsOpen}
                    rows={reviewRows}
                    onEdit={goTo}
                    showNotes={notesInReview}
                    notes={details}
                    onNotes={setDetails}
                    errors={errorTexts(['name', 'phone', 'email'])}
                    onBlur={blur}
                  />
                )}
              </motion.div>

              <ul
                aria-label={t('assurances.ariaLabel')}
                className="mt-10 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-slate-600"
              >
                <li className="inline-flex items-center gap-1.5">
                  <BadgeCheck size={14} className="text-[#8C6A2F]" aria-hidden="true" />
                  {t('assurances.verified')}
                </li>
                <li className="inline-flex items-center gap-1.5">
                  <ShieldCheck size={14} className="text-[#8C6A2F]" aria-hidden="true" />
                  {t('assurances.background')}
                </li>
                <li className="inline-flex items-center gap-1.5">
                  <Check size={14} className="text-[#8C6A2F]" aria-hidden="true" />
                  {t('assurances.guarantee')}
                </li>
              </ul>
              {/* In place of the floating chat button, which covered prices and choices on this page. */}
              <button
                type="button"
                onClick={openAssistant}
                className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-md text-sm font-semibold text-[#102A43] underline decoration-[#D4A853] decoration-2 underline-offset-4 hover:decoration-[#102A43] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4A853]"
              >
                <MessageCircle size={16} className="text-[#8C6A2F]" aria-hidden="true" />
                {t('askMerk')}
              </button>
            </div>

            <aside className="sticky top-24 hidden lg:block">
              <SummaryPanel data={summary} actions={actions} />
            </aside>
          </div>
        </div>
        <MobileSummaryBar data={summary} actions={actions} />
      </div>
    </MotionConfig>
  );
};
