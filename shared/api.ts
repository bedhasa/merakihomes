import { Booking, CatalogueCategory, CatalogueService, ServicePackage, ServiceQuestion } from './types';
import { defaultLocale, isUiLocale, type UiLocale } from './locales/config';
import { formatDate } from './utils/formatters';
import type { PublicTrust, WorkerLanguage } from './workers/trust';

export type { PublicTrust, TrustBadges, WorkerLanguage } from './workers/trust';

export type FaqRecord = {
  id: string;
  question: string;
  answer: string;
  questionAm: string;
  answerAm: string;
  isActive: boolean;
  displayOrder: number;
  createdAt?: string;
  updatedAt?: string;
};
export type FaqInput = Omit<FaqRecord, 'createdAt' | 'updatedAt'>;

let apiLocale: UiLocale = defaultLocale;

/** Prefer explicit locale for API Accept-Language (web sets this from next-intl). */
export function setApiLocale(locale: string) {
  apiLocale = isUiLocale(locale) ? locale : defaultLocale;
}

export function getApiLocale(): UiLocale {
  if (typeof document !== 'undefined') {
    const lang = document.documentElement.lang?.toLowerCase().split('-')[0];
    if (isUiLocale(lang)) return lang;
  }
  return apiLocale;
}

export async function getPublicFaqs(): Promise<FaqRecord[]> {
  return (await request<{ faqs: FaqRecord[] }>('/api/faqs', { cache: 'no-store' })).faqs;
}
export async function getManagementFaqs(): Promise<FaqRecord[]> {
  return (await request<{ faqs: FaqRecord[] }>('/api/management/faqs')).faqs;
}
export async function createManagementFaq(faq: FaqInput): Promise<FaqRecord> {
  return (await request<{ faq: FaqRecord }>('/api/management/faqs', { method: 'POST', body: JSON.stringify(faq) })).faq;
}
export async function updateManagementFaq(faq: FaqInput): Promise<FaqRecord> {
  return (await request<{ faq: FaqRecord }>(`/api/management/faqs/${encodeURIComponent(faq.id)}`, { method: 'PATCH', body: JSON.stringify(faq) })).faq;
}
export async function deleteManagementFaq(id: string): Promise<void> {
  await request(`/api/management/faqs/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export class ApiError extends Error {
  status: number;
  fields?: Record<string, string>;
  code?: string;
  constructor(message: string, status: number, fields?: Record<string, string>, code?: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.fields = fields;
    this.code = code;
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  const headers = new Headers(init?.headers);
  if (typeof init?.body === 'string' && !headers.has('Content-Type'))
    headers.set('Content-Type', 'application/json');
  if (!headers.has('Accept-Language')) headers.set('Accept-Language', getApiLocale());
  if (!headers.has('X-Locale')) headers.set('X-Locale', getApiLocale());
  try {
    response = await fetch(path, { credentials: 'include', ...init, headers });
  } catch {
    throw new ApiError(
      'Could not reach Meraki Services. Check that the API server is running and try again.',
      0,
      undefined,
      'NETWORK_UNREACHABLE',
    );
  }
  const text = await response.text();
  const data = text
    ? (() => {
        try {
          return JSON.parse(text);
        } catch {
          return {};
        }
      })()
    : {};
  if (!response.ok) {
    const fallback =
      response.status === 413
        ? 'The image or request is too large. Use a smaller photo.'
        : response.status === 404
          ? 'This action is missing on the API. Restart the API server and try again.'
          : response.status === 401
            ? 'Staff sign-in is required.'
            : response.status === 429
              ? 'Too many requests. Please wait and try again.'
              : `The request could not be completed (${response.status}).`;
    const code =
      typeof data?.error?.code === 'string'
        ? data.error.code
        : response.status === 429
          ? 'RATE_LIMITED'
          : undefined;
    throw new ApiError(data?.error?.message || fallback, response.status, data?.error?.fields, code);
  }
  return data as T;
}

export async function getServices(): Promise<CatalogueService[]> {
  const data = await request<{
    services: Array<
      Record<string, unknown> & {
        id: string;
        name: string;
        description: string;
        basePrice: number;
        unit: string;
        durationMinutes: number;
        image: string;
        pricing_type?: 'fixed' | 'quotation';
        displayOrder: number;
        benefits?: string[];
        detail_description?: string;
        suitable_for?: string;
        requirements?: string;
        exclusions?: string;
        category: CatalogueCategory;
      }
    >;
  }>('/api/services');
  return data.services.map((s) => ({
    ...s,
    detailDescription: s.detail_description,
    suitableFor: s.suitable_for,
    pricingType: s.pricing_type || 'quotation',
    iconName: 'Sparkles',
    rating: 0,
    reviewsCount: 0,
    addons: [],
  })) as CatalogueService[];
}

export async function getServiceDetails(
  serviceId: string,
): Promise<{ service: CatalogueService; packages: ServicePackage[]; questions: ServiceQuestion[] }> {
  const data = await request<{
    service: Record<string, unknown> & {
      id: string;
      name: string;
      description: string;
      basePrice: number;
      unit: string;
      durationMinutes: number;
      image: string;
      displayOrder: number;
      category: CatalogueCategory;
      pricing_type?: 'fixed' | 'quotation';
      detailDescription?: string;
      detail_description?: string;
      suitableFor?: string;
      suitable_for?: string;
      requirements?: string;
      exclusions?: string;
    };
    packages: Array<{
      id: string;
      name: string;
      description: string;
      basePrice: number;
      currency: 'ETB' | 'USD';
      durationMinutes: number;
      image?: string;
      features?: string[];
      display_order?: number;
      suitable_for?: string;
      requirements?: string;
      exclusions?: string;
    }>;
    questions?: ServiceQuestion[];
  }>(`/api/services/${encodeURIComponent(serviceId)}`);
  return {
    service: {
      ...data.service,
      detailDescription: data.service.detailDescription || data.service.detail_description,
      suitableFor: data.service.suitableFor || data.service.suitable_for,
      requirements: data.service.requirements,
      exclusions: data.service.exclusions,
      pricingType: data.service.pricing_type || 'quotation',
      iconName: 'Sparkles',
      rating: 0,
      reviewsCount: 0,
      addons: [],
    } as CatalogueService,
    packages: data.packages.map((pack) => ({
      ...pack,
      suitableFor: pack.suitable_for,
      requirements: pack.requirements,
      exclusions: pack.exclusions,
      displayOrder: pack.display_order,
    })),
    questions: data.questions ?? [],
  };
}

export type WorkerSelectionMode = 'customer_selected' | 'meraki_matched' | 'operations_review';
export type EligibleWorker = {
  id: string;
  workerId: string | null;
  name: string;
  photoUrl: string;
  serviceArea: string;
  skills: string[];
  baseRate: number | null;
  rateCurrency: string | null;
  rating: number | null;
  reviewCount: number;
  isDemo: boolean;
  distanceKm: number | null;
  availability: 'available' | 'busy' | 'needs_confirmation';
} & Omit<PublicTrust, 'name'>;
/** The public profile route omits the booking-time fields (rate, distance, availability, demo flag). */
export type PublicWorkerProfile = Omit<
  EligibleWorker,
  'baseRate' | 'rateCurrency' | 'isDemo' | 'distanceKm' | 'availability'
>;
export type PublicWorkerReview = { rating: number; comment: string; submittedAt: string };
export async function getWorkerPublicProfile(
  id: string,
): Promise<{ worker: PublicWorkerProfile; reviews: PublicWorkerReview[] }> {
  return request(`/api/workers/${encodeURIComponent(id)}/profile`);
}
export async function getEligibleWorkers(input: {
  serviceId: string;
  requestedStart: string;
  durationMinutes: number;
  latitude?: number | null;
  longitude?: number | null;
}): Promise<{ workers: EligibleWorker[]; availabilitySource: string; demoData: boolean }> {
  const query = new URLSearchParams({
    serviceId: input.serviceId,
    requestedStart: input.requestedStart,
    durationMinutes: String(input.durationMinutes),
  });
  if (input.latitude != null && input.longitude != null) {
    query.set('latitude', String(input.latitude));
    query.set('longitude', String(input.longitude));
  }
  return request(`/api/workers/eligible?${query.toString()}`);
}
export type BookingServiceItemPayload = {
  serviceId: string;
  packageId?: string;
  expectedPackagePrice?: number;
  expectedPackageCurrency?: 'ETB' | 'USD';
  expectedPackageDuration?: number;
  details?: string;
  answers?: Record<string, string>;
  requestedStart?: string;
  workerPreference?: string;
  workerSelectionMode?: WorkerSelectionMode;
  preferredWorkerId?: string;
};
export type BookingRequestPayload = {
  serviceId: string;
  categoryId?: string;
  bookingType?: 'on_demand';
  packageId?: string;
  expectedPackagePrice?: number;
  expectedPackageCurrency?: 'ETB' | 'USD';
  expectedPackageDuration?: number;
  items?: BookingServiceItemPayload[];
  name: string;
  phone: string;
  email?: string;
  neighborhood: string;
  address: string;
  addressId?: string;
  nearbyLandmark?: string;
  latitude?: number | null;
  longitude?: number | null;
  locationMethod?: 'manual' | 'search' | 'map';
  locationConfirmed?: boolean;
  requestedStart: string;
  details: string;
  serviceAnswers?: Record<string, string>;
  workerPreference?: string;
  workerSelectionMode?: WorkerSelectionMode;
  preferredWorkerId?: string;
};
export async function postBooking(payload: BookingRequestPayload, idempotencyKey: string): Promise<Booking> {
  const { booking } = await request<{
    booking: {
      id: string;
      reference: string;
      status: string;
      createdAt?: string;
      created_at?: string;
      serviceName?: string;
      packageName?: string | null;
      startingEstimate?: number | null;
      totalEstimate?: number | null;
      currency?: string;
      durationMinutes?: number;
      items?: Array<{
        serviceName: string;
        packageName?: string | null;
        estimate: number | null;
        durationMinutes: number;
      }>;
    };
  }>('/api/bookings', {
    method: 'POST',
    headers: { 'Idempotency-Key': idempotencyKey },
    body: JSON.stringify(payload),
  });
  const service = (await getServices().catch(() => [])).find((item) => item.id === payload.serviceId);
  const at = new Date(payload.requestedStart);
  const estimate =
    booking.startingEstimate ??
    booking.totalEstimate ??
    (booking.items?.length
      ? booking.items.reduce((sum, item) => sum + (item.estimate ?? 0), 0)
      : service?.pricingType === 'fixed'
        ? service.basePrice
        : 0);
  const itemNames = booking.items?.map((item) => item.serviceName).filter(Boolean);
  return {
    id: booking.reference,
    serviceId: payload.serviceId,
    packageId: payload.packageId,
    packageName: booking.packageName || undefined,
    serviceName: booking.serviceName || itemNames?.join(', ') || service?.name || 'Home service',
    customerName: payload.name,
    customerPhone: payload.phone,
    customerEmail: payload.email,
    address: payload.address,
    neighborhood: payload.neighborhood,
    date: formatDate(at, defaultLocale),
    timeSlot: formatDate(at, defaultLocale, { hour: 'numeric', minute: '2-digit' }),
    durationHours:
      (booking.durationMinutes ??
        booking.items?.reduce((sum, item) => sum + item.durationMinutes, 0) ??
        service?.durationMinutes ??
        60) / 60,
    cleanersCount: 1,
    addonsSelected: [],
    totalPrice: estimate,
    status: 'requested',
    paymentMethod: 'not_selected',
    paymentStatus: 'pending',
    workerPreference: payload.workerPreference,
    notes: payload.details,
    createdAt: booking.createdAt || booking.created_at || new Date().toISOString(),
  };
}

export type DemoPaymentReceipt = {
  receiptNumber: string;
  bookingReference: string;
  serviceName: string;
  packageName: string;
  bookingTotal: number;
  currency: 'ETB' | 'USD';
  paymentMethod: 'telebirr' | 'cbe';
  transactionReference: string;
  amountPaid: number;
  totalPaid: number;
  remainingBalance: number;
  paymentStatus: string;
  paidAt: string;
  simulated: true;
};
export async function simulateDemoPayment(input: {
  reference: string;
  phone: string;
  provider: 'telebirr' | 'cbe';
  amount: number;
  outcome: 'success' | 'failed' | 'cancelled';
  paymentType: 'full' | 'partial';
  idempotencyKey: string;
}): Promise<{ receipt: DemoPaymentReceipt | null; paymentStatus: string; message: string }> {
  return request(`/api/bookings/${encodeURIComponent(input.reference)}/demo-payment`, {
    method: 'POST',
    headers: { 'Idempotency-Key': input.idempotencyKey },
    body: JSON.stringify(input),
  });
}
export async function lookupDemoReceipt(reference: string, phone: string): Promise<DemoPaymentReceipt> {
  return (
    await request<{ receipt: DemoPaymentReceipt }>('/api/payments/receipt-lookup', {
      method: 'POST',
      body: JSON.stringify({ reference, phone }),
    })
  ).receipt;
}

export type ManagementBooking = {
  id: string;
  reference: string;
  serviceId: string;
  serviceName: string;
  packageName: string | null;
  status: string;
  source: string;
  customerId?: string | null;
  customerName: string;
  customerPhone: string;
  customerEmail: string | null;
  address: string;
  neighborhood: string;
  requestedStart: string;
  durationMinutes: number;
  notes: string;
  serviceAnswers: Record<string, string>;
  nearbyLandmark: string;
  latitude: number | null;
  longitude: number | null;
  locationMethod: string;
  locationConfirmed: boolean;
  locationReviewStatus: string;
  locationReviewNote: string;
  internalNotes: string;
  startingEstimate: number | null;
  agreedAmount: number | null;
  currency: string;
  createdAt: string;
  assignedWorker?: string | null;
  amountPaid?: number | null;
  preferredWorkerId?: string | null;
  workerSelectionMode?: WorkerSelectionMode;
  payments?: Array<{
    id: string;
    amount: number;
    provider: string | null;
    status: string;
    paymentStage: string;
    transactionReference: string | null;
    simulated: boolean;
    createdAt: string;
  }>;
};
export type ManagementBookingItem = {
  id: string;
  itemNumber: number;
  serviceId: string;
  serviceName: string;
  packageId: string | null;
  packageName: string | null;
  status: string;
  requestedStart: string | null;
  confirmedStart: string | null;
  durationMinutes: number;
  estimate: number | null;
  approvedAmount: number | null;
  currency: string;
  pricingModel: string;
  notes: string;
  answers: Record<string, unknown>;
  workerSelectionMode: WorkerSelectionMode;
  preferredWorkerId: string | null;
  suggestedWorkerId: string | null;
  workerStatus?: WorkerProgressStatus | null;
  workerStatusUpdatedAt?: string | null;
  assignments: Array<{
    id: string;
    workerId: string;
    workerName: string;
    status: string;
    startsAt: string | null;
    endsAt: string | null;
    customerApprovedAt: string | null;
  }>;
  history: Array<{
    fromStatus: string | null;
    toStatus: string;
    reason: string;
    actor: string;
    createdAt: string;
  }>;
};
export type WorkerProgressStatus = 'assigned' | 'on_the_way' | 'arrived' | 'work_started' | 'work_completed';
export type ManagementWorkerProposal = {
  id: string;
  itemId: string;
  status: string;
  proposedValues: { workerId?: string; replaceWorkerId?: string | null };
  customerDecidedAt: string | null;
  reason: string;
  createdAt: string;
};
export async function getManagementBookings(_legacyToken?: string): Promise<ManagementBooking[]> {
  return (await request<{ bookings: ManagementBooking[] }>('/api/management/bookings')).bookings;
}
export async function cancelManagementBooking(
  id: string,
  reason: string,
  _legacyToken?: string,
): Promise<void> {
  await request(`/api/management/bookings/${encodeURIComponent(id)}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status: 'cancelled', reason }),
  });
}
export async function updateManagementBookingStatus(
  id: string,
  status: string,
  reason: string,
): Promise<void> {
  await request(`/api/management/bookings/${encodeURIComponent(id)}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status, reason }),
  });
}
export async function searchLocations(
  query: string,
): Promise<Array<{ label: string; latitude: number; longitude: number }>> {
  return (
    await request<{ results: Array<{ label: string; latitude: number; longitude: number }> }>(
      `/api/location/search?q=${encodeURIComponent(query)}`,
    )
  ).results;
}
export async function getManagementBooking(id: string): Promise<{
  booking: ManagementBooking;
  items: ManagementBookingItem[];
  workerProposals: ManagementWorkerProposal[];
  history: Array<{
    oldStatus: string | null;
    newStatus: string;
    actor: string;
    reason: string;
    createdAt: string;
  }>;
  proposals: Array<{
    id: string;
    previousStart: string;
    proposedStart: string;
    reason: string;
    status: string;
    proposedBy: string;
    createdAt: string;
  }>;
  activity: Array<{ actor: string; action: string; reason: string; createdAt: string }>;
}> {
  return request(`/api/management/bookings/${encodeURIComponent(id)}`);
}
export async function updateManagementBookingItemStatus(
  id: string,
  itemId: string,
  status: string,
  reason: string,
): Promise<void> {
  await request(
    `/api/management/bookings/${encodeURIComponent(id)}/items/${encodeURIComponent(itemId)}/status`,
    { method: 'PATCH', body: JSON.stringify({ status, reason }) },
  );
}
export async function updateManagementWorkerProgress(
  id: string,
  itemId: string,
  status: WorkerProgressStatus,
): Promise<void> {
  await request(
    `/api/management/bookings/${encodeURIComponent(id)}/items/${encodeURIComponent(itemId)}/worker-progress`,
    { method: 'PATCH', body: JSON.stringify({ status }) },
  );
}
export async function proposeManagementWorkerChange(
  id: string,
  itemId: string,
  input: { workerId: string; replaceWorkerId?: string; reason: string },
): Promise<void> {
  await request(
    `/api/management/bookings/${encodeURIComponent(id)}/items/${encodeURIComponent(itemId)}/worker-proposals`,
    { method: 'POST', body: JSON.stringify(input) },
  );
}
export async function proposeManagementPriceChange(
  id: string,
  itemId: string,
  input: {
    amount: number;
    currency: 'ETB' | 'USD';
    reason: string;
    lineBreakdown?: Array<{ description: string; quantity: number; unitPrice: number }>;
  },
): Promise<void> {
  await request(
    `/api/management/bookings/${encodeURIComponent(id)}/items/${encodeURIComponent(itemId)}/price-proposals`,
    { method: 'POST', body: JSON.stringify(input) },
  );
}
export async function reviewBookingLocation(
  id: string,
  input: {
    address: string;
    neighborhood: string;
    nearbyLandmark: string;
    latitude: number | null;
    longitude: number | null;
    reason: string;
  },
): Promise<void> {
  await request(`/api/management/bookings/${encodeURIComponent(id)}/location`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  });
}
export async function addBookingNote(id: string, note: string): Promise<void> {
  await request(`/api/management/bookings/${encodeURIComponent(id)}/notes`, {
    method: 'POST',
    body: JSON.stringify({ note }),
  });
}
export async function proposeBookingReschedule(
  id: string,
  requestedStart: string,
  reason: string,
): Promise<void> {
  await request(`/api/management/bookings/${encodeURIComponent(id)}/reschedule-proposals`, {
    method: 'POST',
    body: JSON.stringify({ requestedStart, reason }),
  });
}
export async function postContact(payload: {
  name: string;
  phone: string;
  email?: string;
  message: string;
}): Promise<void> {
  await request('/api/contact', { method: 'POST', body: JSON.stringify(payload) });
}
export async function submitWebsiteFeedback(input: { opinion: string; services: string; improve: string; ideas: string; name?: string; contact?: string; website?: string }): Promise<void> {
  await request('/api/feedback', { method: 'POST', body: JSON.stringify(input) });
}
/** What a client sees of a worker on their booking: display name and trust badges only. */
export type BookingWorker = {
  workerId: string;
  name: string;
  photoUrl: string;
  rating: number | null;
  reviewCount: number;
  /** 'preferred' before assignment; otherwise the assignment status ('assigned', 'confirmed', ...). */
  status: string;
  trust: PublicTrust;
};
export type PublicBookingStatus = {
  reference: string;
  status: string;
  serviceName: string;
  requestedStart: string;
  createdAt: string;
  paymentStatus?: string;
  amountPaid?: number;
  remainingBalance?: number;
  packageName?: string | null;
  address?: string;
  neighborhood?: string | null;
  nearbyLandmark?: string | null;
  totalAmount?: number;
  currency?: string;
  workers?: BookingWorker[];
};
export type PublicBookingPhoneResult = Pick<PublicBookingStatus, 'reference' | 'status' | 'serviceName' | 'requestedStart' | 'createdAt'>;
export type PublicBookingLookup =
  | { mode: 'reference'; booking: PublicBookingStatus }
  | { mode: 'phone'; bookings: PublicBookingPhoneResult[] };
export function lookupBooking(input: { mode: 'phone'; phone: string }): Promise<Extract<PublicBookingLookup, { mode: 'phone' }>>;
export function lookupBooking(input: { mode?: 'reference'; reference: string; phone?: string }): Promise<Extract<PublicBookingLookup, { mode: 'reference' }>>;
export async function lookupBooking(input: { mode: 'phone'; phone: string } | { mode?: 'reference'; reference: string; phone?: string }): Promise<PublicBookingLookup> {
  const body = input.mode === 'phone'
    ? { mode: 'phone', phone: input.phone.trim() }
    : { mode: 'reference', reference: input.reference.trim().toUpperCase(), ...(input.phone?.trim() ? { phone: input.phone.trim() } : {}) };
  return request<PublicBookingLookup>('/api/bookings/lookup', {
    method: 'POST',
    body: JSON.stringify(body),
  });
}
/** Public, non-secret feature switches served by the API. */
export type PublicConfig = { demoPayments: boolean };
export async function getPublicConfig(): Promise<PublicConfig> {
  return request('/api/public-config');
}
export type ContactSubmission = {
  id: string;
  name: string;
  phone: string;
  email: string | null;
  message: string;
  status: string;
  createdAt: string;
  submissionType?: 'contact' | 'feedback';
  feedbackServices?: string;
  feedbackImprove?: string;
  feedbackIdeas?: string;
};
export type ShowcaseGiveawaySummary = {
  campaign: { id: string; name: string; startsAt: string; endsAt: string; prizeDescription: string; maxWinners: number; totalEligibleRegistrations: number; status: 'scheduled' | 'open' | 'closed' };
  winners: Array<{ customerId: string; name: string; registrationAt: string; winnerSequence: number; prizeStatus: 'PENDING_REDEMPTION' | 'REDEEMED'; redemptionDetails?: string | null; redeemedAt?: string | null }>;
};
export async function getShowcaseGiveaway(): Promise<ShowcaseGiveawaySummary> {
  return request('/api/management/showcase-giveaway');
}
export async function redeemShowcaseGiveawayPrize(sequence: number, details?: string): Promise<void> {
  await request(`/api/management/showcase-giveaway/winners/${sequence}/redeem`, { method: 'PATCH', body: JSON.stringify({ details }) });
}
export async function getContactSubmissions(_legacyToken?: string): Promise<ContactSubmission[]> {
  return (await request<{ submissions: ContactSubmission[] }>('/api/management/contact-submissions'))
    .submissions;
}
export async function updateContactSubmission(
  id: string,
  input: { status: 'new' | 'in_progress' | 'responded' | 'closed'; note?: string },
): Promise<void> {
  await request(`/api/management/contact-submissions/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  });
}
export type AuditRecord = {
  id: string;
  actor: string;
  action: string;
  entityType: string;
  entityId: string;
  reason: string;
  metadata: Record<string, unknown>;
  createdAt: string;
};
export async function getAuditRecords(query = ''): Promise<AuditRecord[]> {
  return (
    await request<{ events: AuditRecord[] }>(`/api/management/audit?search=${encodeURIComponent(query)}`)
  ).events;
}
export type StaffAccount = {
  id: string;
  name: string;
  email: string;
  role: string;
  isActive: boolean;
  createdAt: string;
};
export async function getStaffAccounts(): Promise<StaffAccount[]> {
  return (await request<{ staff: StaffAccount[] }>('/api/management/staff')).staff;
}
export async function createStaffAccount(input: {
  name: string;
  email: string;
  password: string;
  roleId: 'admin' | 'operations';
}): Promise<void> {
  await request('/api/management/staff', { method: 'POST', body: JSON.stringify(input) });
}
export async function setStaffAccountActive(id: string, active: boolean): Promise<void> {
  await request(`/api/management/staff/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify({ active }),
  });
}
export type ManagementWorker = {
  id: string;
  workerCode: string | null;
  name: string;
  photoUrl: string | null;
  serviceArea: string | null;
  status: string;
  eligibility: string;
  baseRate: number | null;
  currency: string | null;
  rating: number | null;
  reviewCount: number;
  isDemo: boolean;
  hasProfessionalAccount?: boolean;
  phone?: string | null;
  activeAssignments?: number;
  skills: string[];
  /** Active, eligible and fully verified: the only workers clients can be matched with. */
  bookable: boolean;
  /** Warning codes such as 'no_consent', 'fayda_missing', 'police_expiring', 'no_working_hours'. Never Fayda data. */
  warnings: string[];
};
export async function getManagementWorkers(): Promise<ManagementWorker[]> {
  return (await request<{ workers: ManagementWorker[] }>('/api/management/workers')).workers;
}
/** The detail route returns the base row only: no skills, bookable, warnings or hasProfessionalAccount. */
export type ManagementWorkerDetail = Omit<
  ManagementWorker,
  'skills' | 'bookable' | 'warnings' | 'hasProfessionalAccount'
>;
export async function getManagementWorker(id: string): Promise<{
  worker: ManagementWorkerDetail;
  services: Array<{ id: string; name: string; status: string }>;
  history: Array<{ reference: string; serviceName: string; status: string; startsAt: string | null }>;
}> {
  return request(`/api/management/workers/${encodeURIComponent(id)}`);
}
// ---- Worker profiles (staff) ----
export type WorkerDocumentType =
  | 'fayda_front'
  | 'fayda_back'
  | 'police_clearance'
  | 'medical_certificate'
  | 'guarantee_letter'
  | 'broker_agreement'
  | 'training_certificate';
export type WorkerDocumentStatus = 'pending' | 'approved' | 'rejected' | 'expired';
export type WorkerDocument = {
  id: string;
  type: WorkerDocumentType;
  status: WorkerDocumentStatus;
  issuedOn: string | null;
  expiresOn: string | null;
  reviewReason: string;
  reviewedAt: string | null;
  reviewedBy: string | null;
  originalFilename: string;
  mimeType: string;
  sizeBytes: number;
  createdAt: string;
};
export type WorkHistoryEntry = {
  id?: string;
  role: string;
  employer: string;
  startedOn: string | null;
  endedOn: string | null;
  refereeName: string;
  refereePhone: string;
};
export type Training = {
  id?: string;
  name: string;
  issuer: string;
  year: number | null;
  /** A training_certificate document uploaded for this worker. */
  documentId: string | null;
};
export type WorkerChecklist = {
  consent: boolean;
  faydaNumber: boolean;
  faydaVerified: boolean;
  policeClearance: 'valid' | 'pending' | 'expired' | 'missing';
  policeExpiresOn: string | null;
  adult: boolean;
  services: boolean;
  /** Informational only: false when no working hours are set, so the worker cannot be assigned yet. */
  workingHours: boolean;
};
/** The editable identity and CV fields. Free-text fields are always strings ('' when empty). */
export type WorkerProfileInput = {
  firstName: string;
  fathersName: string;
  grandfathersName: string;
  phone: string;
  addressSubcity: string;
  addressWoreda: string;
  addressKebele: string;
  addressHouseNumber: string;
  educationLevel: string;
  languagesOther: string;
  emergencyName: string;
  emergencyRelationship: string;
  emergencyPhone: string;
  guarantorName: string;
  guarantorRelationship: string;
  guarantorPhone: string;
  guarantorAddress: string;
  bio: string;
  bioAm: string;
  photoUrl: string;
  serviceArea: string;
  gender: 'female' | 'male' | null;
  /** YYYY-MM-DD. Must show the worker is 18 or older. */
  dateOfBirth: string | null;
  yearsExperience: number | null;
  languages: WorkerLanguage[];
  liveArrangement: 'live_in' | 'live_out' | 'either' | null;
  workSchedule: 'full_time' | 'part_time' | 'either' | null;
};
export type WorkerProfile = WorkerProfileInput & {
  id: string;
  workerCode: string | null;
  fullName: string;
  /** Only the last four digits ever leave the server, except through revealWorkerFayda. */
  faydaLast4: string | null;
  faydaVerifiedAt: string | null;
  faydaVerifiedBy: string | null;
  consentRecordedAt: string | null;
  consentRecordedBy: string | null;
  agreementSignedOn: string | null;
  status: string;
  eligibility: string;
};
export type WorkerProfileDetail = {
  profile: WorkerProfile;
  workHistory: WorkHistoryEntry[];
  trainings: Training[];
  documents: WorkerDocument[];
  checklist: WorkerChecklist;
  bookable: boolean;
  /** Exactly what clients see for this worker. */
  trust: PublicTrust;
};
const workerPath = (id: string) => `/api/management/workers/${encodeURIComponent(id)}`;
export async function getWorkerProfile(id: string): Promise<WorkerProfileDetail> {
  return request(`${workerPath(id)}/profile`, { cache: 'no-store' });
}
/** Fields left out keep their current value. */
export async function saveWorkerProfile(id: string, input: Partial<WorkerProfileInput>): Promise<void> {
  await request(`${workerPath(id)}/profile`, { method: 'PUT', body: JSON.stringify(input) });
}
export async function saveWorkerHistory(id: string, entries: WorkHistoryEntry[]): Promise<WorkHistoryEntry[]> {
  return (
    await request<{ workHistory: WorkHistoryEntry[] }>(`${workerPath(id)}/work-history`, {
      method: 'PUT',
      body: JSON.stringify({ entries }),
    })
  ).workHistory;
}
export async function saveWorkerTrainings(id: string, entries: Training[]): Promise<Training[]> {
  return (
    await request<{ trainings: Training[] }>(`${workerPath(id)}/trainings`, {
      method: 'PUT',
      body: JSON.stringify({ entries }),
    })
  ).trainings;
}
/** Takes the 12-digit FIN or 16-digit FAN. Clears any earlier verification. Returns the last four digits. */
export async function setWorkerFayda(id: string, number: string): Promise<string> {
  return (
    await request<{ faydaLast4: string }>(`${workerPath(id)}/fayda`, {
      method: 'PUT',
      body: JSON.stringify({ number }),
    })
  ).faydaLast4;
}
export async function verifyWorkerFayda(id: string): Promise<void> {
  await request(`${workerPath(id)}/fayda/verify`, { method: 'POST' });
}
/** Audited: every call is logged against the staff member. */
export async function revealWorkerFayda(id: string): Promise<string> {
  return (
    await request<{ number: string }>(`${workerPath(id)}/fayda/reveal`, {
      method: 'POST',
      cache: 'no-store',
    })
  ).number;
}
export async function recordWorkerConsent(id: string, agreementSignedOn?: string): Promise<void> {
  await request(`${workerPath(id)}/consent`, {
    method: 'POST',
    body: JSON.stringify(agreementSignedOn ? { agreementSignedOn } : {}),
  });
}
export async function markWorkerBookable(id: string): Promise<void> {
  await request(`${workerPath(id)}/make-bookable`, { method: 'POST' });
}
/** Sends the raw file, unmodified: documents are evidence, so they are never recompressed. */
export async function uploadWorkerDocument(
  id: string,
  file: File,
  meta: { type: WorkerDocumentType; issuedOn?: string; expiresOn?: string },
): Promise<WorkerDocument> {
  const headers: Record<string, string> = {
    'Content-Type': file.type,
    'X-Document-Type': meta.type,
    'X-Filename': encodeURIComponent(file.name || 'document'),
  };
  if (meta.issuedOn) headers['X-Issued-On'] = meta.issuedOn;
  if (meta.expiresOn) headers['X-Expires-On'] = meta.expiresOn;
  return (
    await request<{ document: WorkerDocument }>(`${workerPath(id)}/documents`, {
      method: 'POST',
      headers,
      body: file,
    })
  ).document;
}
export async function reviewWorkerDocument(
  id: string,
  documentId: string,
  input: { status: 'approved' | 'rejected'; reason?: string; issuedOn?: string | null; expiresOn?: string | null },
): Promise<WorkerDocument> {
  return (
    await request<{ document: WorkerDocument }>(
      `${workerPath(id)}/documents/${encodeURIComponent(documentId)}`,
      { method: 'PATCH', body: JSON.stringify(input) },
    )
  ).document;
}
/** Staff sign in with a cookie session, so the plain URL opens the file in a new tab. Each view is audited. */
export function workerDocumentFileUrl(id: string, documentId: string): string {
  return `${workerPath(id)}/documents/${encodeURIComponent(documentId)}/file`;
}
export async function createManagementWorker(input: {
  name: string;
  serviceArea: string;
  photoUrl: string;
  baseRate: number | null;
  currency: 'ETB' | 'USD';
  status: string;
  eligibility: string;
  serviceIds: string[];
}): Promise<string> {
  return (
    await request<{ worker: { id: string } }>('/api/management/workers', {
      method: 'POST',
      body: JSON.stringify(input),
    })
  ).worker.id;
}
export async function saveManagementWorker(
  id: string,
  input: {
    name: string;
    serviceArea: string;
    photoUrl: string;
    baseRate: number | null;
    currency: 'ETB' | 'USD';
    status: string;
    eligibility: string;
    serviceIds: string[];
  },
): Promise<void> {
  await request(`/api/management/workers/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  });
}
export async function setManagementProfessionalAccount(
  id: string,
  input: { phone: string; password: string },
): Promise<void> {
  await request(`/api/management/workers/${encodeURIComponent(id)}/professional-account`, {
    method: 'PUT',
    body: JSON.stringify(input),
  });
}
export type ManagementPayment = {
  id: string;
  transactionReference: string | null;
  method: string;
  status: string;
  simulated: boolean;
  amount: number;
  currency: string;
  createdAt: string;
  bookingReference: string;
  serviceName: string;
  customerName: string;
  totalPaid: number | null;
  remainingBalance: number | null;
};
export async function getManagementPayments(): Promise<ManagementPayment[]> {
  return (await request<{ payments: ManagementPayment[] }>('/api/management/payments')).payments;
}
export async function assignManagementBooking(
  id: string,
  input: {
    workerId: string;
    reason: string;
    itemId?: string;
    replaceWorkerId?: string;
    approvalProposalId?: string;
  },
): Promise<void> {
  await request(`/api/management/bookings/${encodeURIComponent(id)}/assignments`, {
    method: 'POST',
    body: JSON.stringify(input),
  });
}
export type CustomerAccount = {
  id: string;
  name: string;
  email: string;
  firstName: string;
  lastName: string;
  phone?: string | null;
};
export async function loginCustomer(email: string, password: string): Promise<CustomerAccount> {
  return (
    await request<{ customer: CustomerAccount }>('/api/customers/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    })
  ).customer;
}
export async function loginCustomerWithGoogle(credential: string): Promise<CustomerAccount> {
  return (
    await request<{ customer: CustomerAccount }>('/api/customers/google', {
      method: 'POST',
      body: JSON.stringify({ credential }),
    })
  ).customer;
}
export async function requestCustomerPasswordReset(email: string): Promise<void> {
  await request<{ message: string }>('/api/customers/password-reset/request', {
    method: 'POST',
    body: JSON.stringify({ email }),
  });
}
export async function completeCustomerPasswordReset(input: {
  token: string;
  password: string;
  confirmPassword: string;
}): Promise<void> {
  await request<{ message: string }>('/api/customers/password-reset/complete', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}
export async function registerCustomer(input: {
  name: string;
  email: string;
  phone: string;
  password: string;
}, options: { showcase?: boolean } = {}): Promise<{ customer: CustomerAccount; giveaway: { won: boolean; winnerSequence?: number } | null }> {
  return (
    await request<{ customer: CustomerAccount; giveaway: { won: boolean; winnerSequence?: number } | null }>('/api/customers/register', {
      method: 'POST',
      body: JSON.stringify({ ...input, showcase: options.showcase === true }),
    })
  );
}
export type CustomerAddress = {
  id: string;
  label: string;
  city: string;
  subCity: string;
  area: string;
  streetBuilding: string;
  landmark: string;
  directions: string;
  latitude: number | null;
  longitude: number | null;
  isDefault: boolean;
  createdAt: string;
};

export async function getCustomerAddresses(): Promise<CustomerAddress[]> {
  return (await request<{ addresses: CustomerAddress[] }>('/api/customers/me/addresses')).addresses;
}

export type CustomerAddressInput = Omit<CustomerAddress, 'id' | 'createdAt' | 'isDefault'> & { isDefault?: boolean };
export async function createCustomerAddress(input: CustomerAddressInput): Promise<CustomerAddress> {
  return (await request<{ address: CustomerAddress }>('/api/customers/me/addresses', {
    method: 'POST',
    body: JSON.stringify(input),
  })).address;
}

export async function updateCustomerAddress(id: string, input: CustomerAddressInput): Promise<CustomerAddress> {
  return (await request<{ address: CustomerAddress }>(`/api/customers/me/addresses/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  })).address;
}

export async function deleteCustomerAddress(id: string): Promise<void> {
  await request(`/api/customers/me/addresses/${encodeURIComponent(id)}`, { method: 'DELETE' });
}
export async function getCustomerAccount(): Promise<CustomerAccount> {
  return (await request<{ customer: CustomerAccount }>('/api/customers/me')).customer;
}
export async function updateCustomerName(input: {
  firstName: string;
  lastName: string;
}): Promise<CustomerAccount> {
  return (
    await request<{ customer: CustomerAccount }>('/api/customers/me/name', {
      method: 'PATCH',
      body: JSON.stringify(input),
    })
  ).customer;
}
export async function updateCustomerProfile(input: {
  name: string;
  email: string;
  phone: string;
}): Promise<CustomerAccount> {
  await request<{ customer: CustomerAccount }>('/api/customers/me', {
    method: 'PATCH',
    body: JSON.stringify(input),
  });
  return getCustomerAccount();
}
export type CustomerBookingItem = {
  id: string;
  serviceName: string;
  packageName: string | null;
  status: string;
  workerStatus: WorkerProgressStatus | null;
  workerStatusUpdatedAt: string | null;
  requestedStart: string | null;
  estimate: number | null;
  currency: string;
  reviewSubmitted: boolean;
};
export type CustomerPaymentStatus = 'paid' | 'partial' | 'unpaid';
export type CustomerBooking = {
  reference: string;
  service_name: string;
  status: string;
  requested_start: string;
  created_at: string;
  startingEstimate: number | string | null;
  agreedAmount: number | string | null;
  currency: string;
  amountPaid: number | string;
  remainingBalance: number | string;
  paymentStatus?: CustomerPaymentStatus;
  items: CustomerBookingItem[];
  workers?: BookingWorker[];
};
export type CustomerBookingDetail = {
  booking: { id: string; reference: string; serviceName: string; status: string; requestedStart: string; createdAt: string; address: string; neighborhood: string; nearbyLandmark: string; startingEstimate: number | string | null; agreedAmount: number | string | null; currency: string };
  items: CustomerBookingItem[];
  history: Array<{ oldStatus: string | null; newStatus: string; reason: string; createdAt: string }>;
  payment: { amountPaid: number; balance: number; status: string };
  receiptAvailable: boolean;
};
export async function getCustomerBookingDetail(reference: string): Promise<CustomerBookingDetail> {
  return request(`/api/customers/me/bookings/${encodeURIComponent(reference)}`, { cache: 'no-store' });
}
export type CustomerReceipt = {
  company: { name: string; website: string };
  receiptNumber: string; bookingReference: string; customerName: string; serviceName: string; packageName: string | null;
  items: Array<{ serviceName: string; packageName: string | null; amount: number | null; currency: string }>;
  address: string; neighborhood: string; nearbyLandmark: string; requestedStart: string; currency: string;
  payments: Array<{ paymentMethod: string; transactionReference: string | null; amount: number; currency: string; paidAt: string | null }>;
  totalAmount: number; amountReceived: number; outstandingBalance: number;
};
export async function getCustomerReceipt(reference: string): Promise<CustomerReceipt> {
  return (await request<{ receipt: CustomerReceipt }>(`/api/customers/me/bookings/${encodeURIComponent(reference)}/receipt`, { cache: 'no-store' })).receipt;
}
export function getCustomerReceiptPdfUrl(reference: string): string { return `/api/customers/me/bookings/${encodeURIComponent(reference)}/receipt.pdf`; }
export async function getCustomerBookings(): Promise<CustomerBooking[]> {
  return (
    await request<{
      bookings: CustomerBooking[];
    }>('/api/customers/me/bookings', { cache: 'no-store' })
  ).bookings;
}
export type CustomerPriceProposal = {
  id: string;
  itemId: string;
  bookingReference: string;
  serviceName: string;
  amount: number | string;
  currency: string;
  reason: string;
  status: 'draft' | 'sent' | 'accepted' | 'rejected' | 'withdrawn' | 'expired';
  createdAt: string;
  decidedAt: string | null;
};
export async function getCustomerPriceProposals(): Promise<CustomerPriceProposal[]> {
  return (await request<{ proposals: CustomerPriceProposal[] }>('/api/customers/me/price-proposals'))
    .proposals;
}
export type ChapaInitializationInput = {
  bookingReference: string;
  callbackUrl: string;
  returnUrl: string;
};
export type ChapaInitializationResult = {
  checkoutUrl: string;
  transactionReference: string;
  message: string;
  status: string;
  data: { checkout_url: string };
};
export async function initializeChapaPayment(
  input: ChapaInitializationInput,
): Promise<ChapaInitializationResult> {
  return request('/api/payments/chapa/initialize', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}
export type ChapaReconciliationResult = {
  transactionReference: string;
  bookingReference: string;
  paymentStatus: 'verified' | 'failed' | 'pending_verification';
  duplicate: boolean;
};
export async function reconcileChapaPayment(
  transactionReference: string,
): Promise<ChapaReconciliationResult> {
  return request(`/api/payments/chapa/callback?tx_ref=${encodeURIComponent(transactionReference)}`);
}
export async function submitCustomerReview(input: {
  bookingReference: string;
  itemId: string;
  rating: number;
  comment: string;
}): Promise<void> {
  await request('/api/customers/me/reviews', { method: 'POST', body: JSON.stringify(input) });
}
export type CustomerBookingProposal = {
  id: string;
  itemId: string;
  bookingReference: string;
  serviceName: string;
  proposedWorkerName: string | null;
  type: string;
  oldValues: Record<string, unknown>;
  proposedValues: Record<string, unknown>;
  reason: string;
  createdAt: string;
};
export async function getCustomerBookingProposals(): Promise<CustomerBookingProposal[]> {
  return (await request<{ proposals: CustomerBookingProposal[] }>('/api/customers/me/booking-proposals'))
    .proposals;
}
export async function decideCustomerBookingProposal(
  id: string,
  decision: 'accepted' | 'rejected',
): Promise<void> {
  await request(`/api/customers/me/booking-proposals/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify({ decision }),
  });
}
export type CustomerApproval = {
  id: string;
  kind: 'worker' | 'schedule' | 'price';
  bookingReference: string;
  serviceName: string;
  workerName: string | null;
  reason: string;
  createdAt: string;
  proposedStart: string | null;
  proposedAmount: number | null;
  currency: string | null;
};
export async function getCustomerApprovals(): Promise<CustomerApproval[]> {
  return (await request<{ approvals: CustomerApproval[] }>('/api/customers/me/approvals')).approvals;
}
export async function decideCustomerApproval(
  kind: CustomerApproval['kind'],
  id: string,
  decision: 'accepted' | 'rejected',
): Promise<void> {
  await request(`/api/customers/me/approvals/${kind}/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify({ decision }),
  });
}
export async function logoutCustomer(): Promise<void> {
  await request('/api/customers/logout', { method: 'POST' });
}
export async function loginStaff(
  email: string,
  password: string,
): Promise<{ id: string; name: string; email: string; role: string }> {
  return (
    await request<{ staff: { id: string; name: string; email: string; role: string } }>(
      '/api/management/auth/login',
      { method: 'POST', body: JSON.stringify({ email, password }) },
    )
  ).staff;
}
export async function getStaffAccount(): Promise<{ id: string; name: string; email: string; role: string }> {
  return (
    await request<{ staff: { id: string; name: string; email: string; role: string } }>(
      '/api/management/auth/me',
    )
  ).staff;
}
export async function logoutStaff(): Promise<void> {
  await request('/api/management/auth/logout', { method: 'POST' });
}
export type ManagementCustomer = {
  id: string;
  name: string;
  email: string | null;
  phone?: string | null;
  status: string;
  createdAt: string;
  bookings: number;
  accountType?: string;
};
export async function getManagementCustomers(query = ''): Promise<ManagementCustomer[]> {
  return (
    await request<{ customers: ManagementCustomer[] }>(
      `/api/management/customers?search=${encodeURIComponent(query)}`,
    )
  ).customers;
}
export async function getManagementCustomer(id: string): Promise<{
  customer: ManagementCustomer;
  addresses: Array<{
    id: string;
    label: string;
    city: string;
    subCity: string;
    area: string;
    streetBuilding: string;
    landmark: string;
    isDefault: boolean;
  }>;
  bookings: Array<{
    id: string;
    reference: string;
    status: string;
    serviceName: string;
    requestedStart: string;
    createdAt: string;
  }>;
}> {
  return request(`/api/management/customers/${encodeURIComponent(id)}`);
}
export async function saveManagementCustomer(
  id: string,
  input: { name?: string; phone?: string; status?: string },
): Promise<void> {
  await request(`/api/management/customers/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  });
}
export type ManagementCategory = {
  id: string;
  name: string;
  name_am: string | null;
  description: string;
  description_am: string | null;
  image: string;
  benefits?: string[];
  display_order: number;
  is_active: boolean;
  service_count?: number;
  visible_service_count?: number;
};
export type ManagementCategoryInput = {
  id: string;
  name: string;
  description: string;
  image: string;
  benefits?: string[];
  displayOrder: number;
  active: boolean;
};
export type ManagementService = {
  id: string;
  name: string;
  name_am?: string | null;
  description: string;
  detail_description?: string;
  suitable_for?: string;
  requirements?: string;
  exclusions?: string;
  description_am?: string | null;
  category_id: string;
  category_name?: string;
  display_order: number;
  pricing_type: 'fixed' | 'quotation';
  base_price: string | number;
  currency: string;
  unit: string;
  is_active: boolean;
  image?: string;
  estimated_duration_minutes?: number;
  package_count?: number;
};
export type ManagementServicePackage = {
  id: string;
  name: string;
  name_am?: string | null;
  description: string;
  suitable_for?: string;
  requirements?: string;
  exclusions?: string;
  description_am?: string | null;
  base_price: string | number;
  currency: 'ETB' | 'USD';
  estimated_duration_minutes: number;
  is_active: boolean;
  image?: string;
  features?: string[];
  display_order?: number;
};
export type HomePromotion = {
  id: string;
  title: string;
  body: string;
  code: string;
  imageUrl: string;
  mobileImageUrl: string;
  isActive: boolean;
  displayOrder: number;
  updatedAt?: string;
};
export async function getHomePromotions(): Promise<
  Array<Pick<HomePromotion, 'id' | 'title' | 'body' | 'code' | 'imageUrl' | 'mobileImageUrl'>>
> {
  return (
    await request<{
      promotions: Array<
        Pick<HomePromotion, 'id' | 'title' | 'body' | 'code' | 'imageUrl' | 'mobileImageUrl'>
      >;
    }>('/api/home-promotions')
  ).promotions;
}
export async function getManagementHomePromotions(): Promise<HomePromotion[]> {
  return (await request<{ promotions: HomePromotion[] }>('/api/management/home-promotions')).promotions;
}

export type CareerApplicationField = {
  id: string;
  label: string;
  type: 'text' | 'textarea' | 'email' | 'number' | 'select';
  required: boolean;
  options: string[];
};
export type CareerJob = {
  id: string;
  slug: string;
  title: string;
  department: string;
  employmentType: 'Full-time' | 'Part-time' | 'Contract' | 'Temporary';
  city: string;
  subCity: string;
  description: string;
  requirements: string;
  applicationFields: CareerApplicationField[];
  status: 'draft' | 'open' | 'closed';
  createdAt: string;
  updatedAt: string;
  publishedAt: string | null;
  applicationCount?: number;
};
export type CareerApplication = {
  id: string;
  jobId: string;
  fullName: string;
  phone: string;
  subCity: string;
  answers: Record<string, string>;
  status: 'new' | 'reviewing' | 'shortlisted' | 'rejected' | 'hired';
  submittedAt: string;
  updatedAt: string;
};
export type CareerJobInput = Omit<CareerJob, 'id' | 'slug' | 'createdAt' | 'updatedAt' | 'publishedAt' | 'applicationCount'>;
export async function getPublicCareerJobs(): Promise<CareerJob[]> {
  return (await request<{ jobs: CareerJob[] }>('/api/career-jobs', { cache: 'no-store' })).jobs;
}
export async function getPublicCareerJob(slug: string): Promise<CareerJob> {
  return (await request<{ job: CareerJob }>(`/api/career-jobs/${encodeURIComponent(slug)}`, { cache: 'no-store' })).job;
}
export async function submitCareerApplication(slug: string, input: {
  fullName: string; phone: string; subCity: string; answers: Record<string, string>;
}): Promise<{ id: string; submittedAt: string; message: string }> {
  return (await request<{ application: { id: string; submittedAt: string; message: string } }>(`/api/career-jobs/${encodeURIComponent(slug)}/applications`, {
    method: 'POST', body: JSON.stringify(input),
  })).application;
}
export async function getManagementCareerJobs(): Promise<CareerJob[]> {
  return (await request<{ jobs: CareerJob[] }>('/api/management/career-jobs')).jobs;
}
export async function createManagementCareerJob(input: CareerJobInput): Promise<CareerJob> {
  return (await request<{ job: CareerJob }>('/api/management/career-jobs', { method: 'POST', body: JSON.stringify(input) })).job;
}
export async function saveManagementCareerJob(id: string, input: CareerJobInput): Promise<CareerJob> {
  return (await request<{ job: CareerJob }>(`/api/management/career-jobs/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(input) })).job;
}
export async function getManagementCareerApplications(jobId: string): Promise<CareerApplication[]> {
  return (await request<{ applications: CareerApplication[] }>(`/api/management/career-jobs/${encodeURIComponent(jobId)}/applications`)).applications;
}
export async function updateManagementCareerApplication(id: string, status: CareerApplication['status']): Promise<void> {
  await request(`/api/management/career-applications/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify({ status }) });
}
function promotionImageUrl(url: string): string {
  const value = String(url || '').trim();
  if (!value || value.startsWith('data:') || value.startsWith('blob:')) return '';
  return value.slice(0, 1000);
}
function homePromotionPayload(
  input: Omit<HomePromotion, 'id' | 'updatedAt'>,
): Omit<HomePromotion, 'id' | 'updatedAt'> {
  return {
    title: String(input.title || '').trim(),
    body: String(input.body || '').slice(0, 300),
    code: String(input.code || '').slice(0, 40),
    imageUrl: promotionImageUrl(input.imageUrl),
    mobileImageUrl: promotionImageUrl(input.mobileImageUrl || input.imageUrl),
    isActive: Boolean(input.isActive),
    displayOrder: Number.isFinite(Number(input.displayOrder))
      ? Math.max(0, Math.round(Number(input.displayOrder)))
      : 0,
  };
}
export async function saveManagementHomePromotion(promotion: HomePromotion): Promise<void> {
  await request(`/api/management/home-promotions/${encodeURIComponent(promotion.id)}`, {
    method: 'PATCH',
    body: JSON.stringify(homePromotionPayload(promotion)),
  });
}
export async function createManagementHomePromotion(
  input: Omit<HomePromotion, 'id' | 'updatedAt'>,
): Promise<HomePromotion> {
  return (
    await request<{ promotion: HomePromotion }>('/api/management/home-promotions', {
      method: 'POST',
      body: JSON.stringify(homePromotionPayload(input)),
    })
  ).promotion;
}
async function compressManagementImage(file: File): Promise<File> {
  if (typeof createImageBitmap !== 'function' || (file.size <= 350_000 && file.type === 'image/jpeg'))
    return file;
  try {
    const bitmap = await createImageBitmap(file);
    const max = 1600;
    const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d');
    if (!context) return file;
    context.drawImage(bitmap, 0, 0, width, height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.82));
    bitmap.close?.();
    if (!blob || (blob.size > file.size && file.size <= 2 * 1024 * 1024)) return file;
    return new File([blob], file.name.replace(/\.[a-z0-9]+$/i, '.jpg'), { type: 'image/jpeg' });
  } catch {
    return file;
  }
}
export async function uploadManagementImage(file: File): Promise<string> {
  const prepared = await compressManagementImage(file);
  if (prepared.size > 6 * 1024 * 1024)
    throw new ApiError('Use a smaller photo, or crop it before uploading.', 413);
  const mime = prepared.type === 'image/jpg' ? 'image/jpeg' : prepared.type || 'image/jpeg';
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(mime))
    throw new ApiError('Upload a JPEG, PNG, or WebP image.', 400);
  return (
    await request<{ url: string }>('/api/management/uploads', {
      method: 'POST',
      headers: { 'Content-Type': mime, 'X-Filename': encodeURIComponent(prepared.name || 'upload.jpg') },
      body: prepared,
    })
  ).url;
}
export type ManagementQuestion = {
  id?: string;
  key: string;
  label: string;
  answerType: 'short_text' | 'number' | 'select' | 'yes_no' | 'photo';
  required: boolean;
  displayOrder: number;
  options: Array<{ value: string; label: string }>;
};
export async function getManagementServiceQuestions(serviceId: string): Promise<ManagementQuestion[]> {
  return (
    await request<{ questions: ManagementQuestion[] }>(
      `/api/management/services/${encodeURIComponent(serviceId)}/questions`,
    )
  ).questions;
}
export async function saveManagementServiceQuestions(
  serviceId: string,
  questions: ManagementQuestion[],
): Promise<void> {
  await request(`/api/management/services/${encodeURIComponent(serviceId)}/questions`, {
    method: 'PUT',
    body: JSON.stringify({ questions }),
  });
}
export async function getManagementServices(): Promise<ManagementService[]> {
  return (await request<{ services: ManagementService[] }>('/api/management/services')).services;
}
export async function getManagementCategories(): Promise<ManagementCategory[]> {
  return (await request<{ categories: ManagementCategory[] }>('/api/management/categories')).categories;
}
export async function createManagementCategory(input: ManagementCategoryInput): Promise<ManagementCategory> {
  return (
    await request<{ category: ManagementCategory }>('/api/management/categories', {
      method: 'POST',
      body: JSON.stringify({ ...input, benefits: input.benefits || [] }),
    })
  ).category;
}
export async function saveManagementCategory(
  id: string,
  input: Omit<ManagementCategoryInput, 'id'>,
): Promise<ManagementCategory> {
  return (
    await request<{ category: ManagementCategory }>(`/api/management/categories/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify({ ...input, benefits: input.benefits || [] }),
    })
  ).category;
}
export async function deleteManagementCategory(id: string): Promise<void> {
  await request(`/api/management/categories/${encodeURIComponent(id)}`, { method: 'DELETE' });
}
export async function createManagementService(input: {
  id: string;
  categoryId: string;
  displayOrder?: number;
  name: string;
  description: string;
  detailDescription?: string;
  suitableFor?: string;
  requirements?: string;
  exclusions?: string;
  pricingType: 'fixed' | 'quotation';
  basePrice: number;
  currency: 'ETB' | 'USD';
  unit: string;
  durationMinutes: number;
  image: string;
  active: boolean;
}): Promise<void> {
  await request('/api/management/services', { method: 'POST', body: JSON.stringify(input) });
}
export async function saveManagementService(service: ManagementService): Promise<ManagementService> {
  const { service: saved } = await request<{ service: ManagementService }>(
    `/api/management/services/${encodeURIComponent(service.id)}`,
    {
      method: 'PATCH',
      body: JSON.stringify({
        name: service.name,
        description: service.description,
        detailDescription: service.detail_description || '',
        suitableFor: service.suitable_for || '',
        requirements: service.requirements || '',
        exclusions: service.exclusions || '',
        categoryId: service.category_id,
        displayOrder: service.display_order,
        pricingType: service.pricing_type,
        basePrice: Number(service.base_price),
        currency: service.currency,
        unit: service.unit,
        durationMinutes: service.estimated_duration_minutes,
        image: service.image || '',
        active: service.is_active,
      }),
    },
  );
  return saved;
}
export async function deleteManagementService(id: string): Promise<void> {
  await request(`/api/management/services/${encodeURIComponent(id)}`, { method: 'DELETE' });
}
export async function deleteManagementServicePackage(serviceId: string, packageId: string): Promise<void> {
  await request(
    `/api/management/services/${encodeURIComponent(serviceId)}/packages/${encodeURIComponent(packageId)}`,
    { method: 'DELETE' },
  );
}
export async function getManagementServicePackages(serviceId: string): Promise<ManagementServicePackage[]> {
  return (
    await request<{ packages: ManagementServicePackage[] }>(
      `/api/management/services/${encodeURIComponent(serviceId)}/packages`,
    )
  ).packages;
}
export async function createManagementServicePackage(
  serviceId: string,
  pkg: Omit<ManagementServicePackage, 'id' | 'base_price'> & { base_price: number },
): Promise<void> {
  await request(`/api/management/services/${encodeURIComponent(serviceId)}/packages`, {
    method: 'POST',
    body: JSON.stringify({
      name: pkg.name,
      description: pkg.description,
      basePrice: pkg.base_price,
      currency: pkg.currency,
      durationMinutes: pkg.estimated_duration_minutes,
      active: pkg.is_active,
      image: pkg.image || '', features: pkg.features || [], displayOrder: pkg.display_order || 0,
      suitableFor: pkg.suitable_for || '', requirements: pkg.requirements || '', exclusions: pkg.exclusions || '',
    }),
  });
}
export async function saveManagementServicePackage(
  serviceId: string,
  pkg: ManagementServicePackage,
): Promise<void> {
  await request(
    `/api/management/services/${encodeURIComponent(serviceId)}/packages/${encodeURIComponent(pkg.id)}`,
    {
      method: 'PATCH',
      body: JSON.stringify({
        name: pkg.name,
        description: pkg.description,
        basePrice: Number(pkg.base_price),
        currency: pkg.currency,
        durationMinutes: pkg.estimated_duration_minutes,
        active: pkg.is_active,
        image: pkg.image || '', features: pkg.features || [], displayOrder: pkg.display_order || 0,
        suitableFor: pkg.suitable_for || '', requirements: pkg.requirements || '', exclusions: pkg.exclusions || '',
      }),
    },
  );
}

// ---------------------------------------------------------------------------
// Notifications (backend/notifications). One client for every signed-in audience.
// ---------------------------------------------------------------------------

export type NotificationAudience = 'customer' | 'staff';
export type NotificationCategory = 'booking' | 'proposal' | 'payment' | 'account' | 'ops';
export type AppNotification = {
  id: string;
  event: string;
  category: NotificationCategory;
  title: string;
  body: string;
  data: Record<string, unknown>;
  actionUrl: string | null;
  entityType: string | null;
  entityId: string | null;
  readAt: string | null;
  createdAt: string;
};
export type NotificationFeed = {
  notifications: AppNotification[];
  unreadCount: number;
  nextCursor: string | null;
};
export type NotificationPreference = {
  category: NotificationCategory;
  locked: boolean;
  email: boolean;
  push: boolean;
};
export type NotificationPreferenceChange = {
  category: NotificationCategory;
  channel: 'email' | 'push';
  enabled: boolean;
};

const notificationBase = (audience: NotificationAudience) =>
  audience === 'staff' ? '/api/management/me' : '/api/customers/me';

export async function listNotifications(
  audience: NotificationAudience,
  options: { before?: string | null; limit?: number } = {},
): Promise<NotificationFeed> {
  const query = new URLSearchParams();
  if (options.limit) query.set('limit', String(options.limit));
  if (options.before) query.set('before', options.before);
  const suffix = query.toString() ? `?${query}` : '';
  return request<NotificationFeed>(`${notificationBase(audience)}/notifications${suffix}`);
}
export async function getUnreadNotificationCount(audience: NotificationAudience): Promise<number> {
  return (await request<{ unreadCount: number }>(`${notificationBase(audience)}/notifications/unread-count`))
    .unreadCount;
}
export async function markNotificationRead(
  audience: NotificationAudience,
  id: string,
): Promise<{ notification: AppNotification; unreadCount: number }> {
  return request(`${notificationBase(audience)}/notifications/${encodeURIComponent(id)}/read`, {
    method: 'POST',
    body: '{}',
  });
}
export async function markAllNotificationsRead(audience: NotificationAudience): Promise<void> {
  await request(`${notificationBase(audience)}/notifications/read-all`, { method: 'POST', body: '{}' });
}
export async function getNotificationPreferences(
  audience: NotificationAudience,
): Promise<NotificationPreference[]> {
  return (
    await request<{ preferences: NotificationPreference[] }>(
      `${notificationBase(audience)}/notification-preferences`,
    )
  ).preferences;
}
export async function updateNotificationPreferences(
  audience: NotificationAudience,
  preferences: NotificationPreferenceChange[],
): Promise<NotificationPreference[]> {
  return (
    await request<{ preferences: NotificationPreference[] }>(
      `${notificationBase(audience)}/notification-preferences`,
      { method: 'PUT', body: JSON.stringify({ preferences }) },
    )
  ).preferences;
}
