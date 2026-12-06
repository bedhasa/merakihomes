import type { ServiceQuestion } from '@shared/types';
import { emailError, landmarkError, nameError, phoneError, type ValidationKey } from './validation';

export { isValidContact } from './validation';

/** Questions the web form can render; photo questions are not supported on web. */
export const isAnswerableQuestion = (question: ServiceQuestion): boolean => question.answerType !== 'photo';

/** Keys of required, answerable questions that have no non-blank answer. */
export function missingRequiredAnswers(
  questions: ServiceQuestion[],
  answers: Record<string, string>,
): string[] {
  return questions
    .filter((q) => q.required && isAnswerableQuestion(q) && !(answers[q.key] ?? '').trim())
    .map((q) => q.key);
}

/** The four booking steps, in order. Labels live under `booking.steps.*`. */
export const BOOKING_STEPS = ['service', 'whenWhere', 'professional', 'reviewSend'] as const;
export type BookingStep = 1 | 2 | 3 | 4;

export const isBookingStep = (value: unknown): value is BookingStep =>
  value === 1 || value === 2 || value === 3 || value === 4;

/** Everything the step rules look at. */
export type StepValues = {
  hasService: boolean;
  packageState: 'idle' | 'loading' | 'ready' | 'error';
  packageCount: number;
  packageId: string;
  hasSelectedPackage: boolean;
  /** Required questions without an answer, with whether each is a choice (select or yes/no). */
  missingAnswers: Array<{ key: string; choice: boolean }>;
  visitAt: string;
  visitInFuture: boolean;
  area: string;
  landmark: string;
  workerMode: 'meraki_matched' | 'customer_selected';
  workerLoading: boolean;
  preferredWorkerAvailable: boolean;
  name: string;
  phone: string;
  email: string;
};

/** A field the customer has to fix, keyed so the page can show the message under it and move focus to it. */
export type FieldIssue = { field: string; key: ValidationKey };

/** Something the customer can only wait for, such as the packages still loading. Shown beside the button. */
export type WaitIssue = 'verifying' | 'verifyFailed' | 'workerChecking';

/**
 * What still stops the customer leaving `step`: a reason to wait, or the fields to fix in page order.
 * An empty result means the step is complete.
 */
export function stepIssues(step: BookingStep, v: StepValues): { wait: WaitIssue | null; fields: FieldIssue[] } {
  const fields: FieldIssue[] = [];
  let wait: WaitIssue | null = null;
  if (step === 1) {
    if (!v.hasService) fields.push({ field: 'service', key: 'service' });
    else if (v.packageState === 'idle' || v.packageState === 'loading') wait = 'verifying';
    // Questions arrive with the service details, so a failed fetch must not let the customer skip required answers.
    else if (v.packageState === 'error') wait = 'verifyFailed';
    else {
      if (v.packageCount > 0 && (!v.packageId || !v.hasSelectedPackage)) fields.push({ field: 'package', key: 'package' });
      for (const answer of v.missingAnswers)
        fields.push({ field: `answer:${answer.key}`, key: answer.choice ? 'answerChoice' : 'answer' });
    }
  }
  if (step === 2) {
    if (!v.visitAt) fields.push({ field: 'visit', key: 'time' });
    else if (!v.visitInFuture) fields.push({ field: 'visit', key: 'timePassed' });
    // Screen order: your area (required), then the optional landmark, which only has a length limit.
    if (!v.area) fields.push({ field: 'area', key: 'area' });
    const landmark = landmarkError(v.landmark);
    if (landmark) fields.push({ field: 'landmark', key: landmark });
  }
  if (step === 3 && v.workerMode === 'customer_selected') {
    if (v.workerLoading) wait = 'workerChecking';
    else if (!v.preferredWorkerAvailable) fields.push({ field: 'worker', key: 'worker' });
  }
  if (step === 4) {
    const name = nameError(v.name);
    if (name) fields.push({ field: 'name', key: name });
    const phone = phoneError(v.phone);
    if (phone) fields.push({ field: 'phone', key: phone });
    const email = emailError(v.email);
    if (email) fields.push({ field: 'email', key: email });
  }
  return { wait, fields };
}

/** The first step that still has something to fix, so a restored or deep-linked visit never skips ahead. */
export function firstIncompleteStep(v: StepValues): BookingStep {
  for (const step of [1, 2, 3] as const) {
    const issues = stepIssues(step, v);
    // Waiting for packages or schedules to load is not a reason to send the customer back; a failed check is.
    if (issues.fields.length || issues.wait === 'verifyFailed') return step;
  }
  return 4;
}
