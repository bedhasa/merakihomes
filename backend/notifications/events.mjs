/**
 * Notification event catalog: the single place that decides who receives what, on which channels.
 *
 * Adding an event:
 *   1. Add an entry here (text key, category, channels per recipient type, action path).
 *   2. Add `notifications.events.<key>.title` / `.body` to shared/locales/en.json and am.json.
 *   3. Call `notifications.enqueue(client, '<event>', { to, data, entity })` inside the business transaction.
 *
 * Channels per recipient type. `in_app` is the feed row and is always written for account holders;
 * guests have no feed, so only email reaches them. Workers have no email address on file.
 */

export const CATEGORIES = ['booking', 'proposal', 'payment', 'account', 'ops'];
export const OPTIONAL_CHANNELS = ['email', 'push'];
export const RECIPIENT_TYPES = ['customer', 'worker', 'staff', 'guest'];

/** Categories each account type may see in its preference screen. */
export const PREFERENCE_CATEGORIES = {
  customer: ['booking', 'proposal', 'payment', 'account'],
  worker: ['booking', 'account'],
  staff: ['ops'],
};

/** Categories whose email/push cannot be turned off (they need the customer's action, or are account security). */
export const LOCKED_CATEGORIES = new Set(['proposal', 'account']);

const customerBookingPath = () => '/my-account/bookings';
const guestBookingPath = () => '/track-booking';

const bookingAudience = {
  customer: ['in_app', 'email', 'push'],
  guest: ['email'],
};

const bookingActions = {
  customer: customerBookingPath,
  guest: guestBookingPath,
};

export const EVENTS = {
  // Customer account
  'account.welcome': {
    key: 'accountWelcome',
    category: 'account',
    channels: { customer: ['in_app', 'email'] },
    action: { customer: () => '/my-account' },
  },

  // Customer booking lifecycle
  'booking.received': {
    key: 'bookingReceived',
    category: 'booking',
    channels: bookingAudience,
    action: bookingActions,
  },
  'booking.confirmed': {
    key: 'bookingConfirmed',
    category: 'booking',
    channels: bookingAudience,
    action: bookingActions,
  },
  'booking.in_progress': {
    key: 'bookingInProgress',
    category: 'booking',
    channels: { customer: ['in_app', 'push'], guest: [] },
    action: bookingActions,
  },
  'booking.completed': {
    key: 'bookingCompleted',
    category: 'booking',
    channels: bookingAudience,
    action: bookingActions,
  },
  'booking.cancelled': {
    key: 'bookingCancelled',
    category: 'booking',
    channels: bookingAudience,
    action: bookingActions,
  },
  'booking.worker_assigned': {
    key: 'bookingWorkerAssigned',
    category: 'booking',
    channels: bookingAudience,
    action: bookingActions,
  },

  // Proposals that need the customer's decision
  'proposal.reschedule': {
    key: 'proposalReschedule',
    category: 'proposal',
    actionRequired: true,
    channels: bookingAudience,
    action: bookingActions,
  },
  'proposal.price': {
    key: 'proposalPrice',
    category: 'proposal',
    actionRequired: true,
    channels: bookingAudience,
    action: bookingActions,
  },
  'proposal.worker': {
    key: 'proposalWorker',
    category: 'proposal',
    actionRequired: true,
    channels: bookingAudience,
    action: bookingActions,
  },

  // Payments
  'payment.received': {
    key: 'paymentReceived',
    category: 'payment',
    channels: { customer: ['in_app', 'email'], guest: ['email'] },
    action: bookingActions,
  },

  // Professionals
  'job.assigned': {
    key: 'jobAssigned',
    category: 'booking',
    channels: { worker: ['in_app', 'push'] },
    action: { worker: () => '/professional' },
  },
  'professional.account_created': {
    key: 'professionalAccountCreated',
    category: 'account',
    channels: { worker: ['in_app'] },
    action: {},
  },

  // Operations alerts for staff
  'ops.booking_received': {
    key: 'opsBookingReceived',
    category: 'ops',
    channels: { staff: ['in_app', 'email'] },
    action: { staff: () => '/bookings' },
  },
  'ops.proposal_decided': {
    key: 'opsProposalDecided',
    category: 'ops',
    channels: { staff: ['in_app', 'email'] },
    action: { staff: () => '/bookings' },
  },
  'ops.payment_received': {
    key: 'opsPaymentReceived',
    category: 'ops',
    channels: { staff: ['in_app'] },
    action: { staff: () => '/payments' },
  },
  'ops.contact_received': {
    key: 'opsContactReceived',
    category: 'ops',
    channels: { staff: ['in_app', 'email'] },
    action: { staff: () => '/contact-submissions' },
  },
};

/** Booking status → customer event. Statuses without an event (e.g. pending) send nothing. */
export const BOOKING_STATUS_EVENTS = {
  confirmed: 'booking.confirmed',
  in_progress: 'booking.in_progress',
  completed: 'booking.completed',
  cancelled: 'booking.cancelled',
};

export function getEvent(eventKey) {
  const event = EVENTS[eventKey];
  if (!event) throw new Error(`Unknown notification event: ${eventKey}`);
  return event;
}

/** True when the recipient may receive `channel` for `event`, given their stored preferences. */
export function channelEnabled(event, channel, preferences) {
  if (channel === 'in_app') return true;
  if (event.actionRequired || LOCKED_CATEGORIES.has(event.category)) return true;
  const stored = preferences?.[`${event.category}:${channel}`];
  return stored === undefined ? true : stored;
}
