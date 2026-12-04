import type { ServiceQuestion } from '@shared/types';

export function isValidContact(name: string, phone: string): boolean {
  return Boolean(name.trim()) && /^\+?[\d\s()-]{7,}$/.test(phone.trim());
}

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
