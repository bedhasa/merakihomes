import React from 'react';

/** A titled card, the building block of the worker tabs. */
export const Section: React.FC<{
  id: string;
  title: string;
  description?: string;
  children: React.ReactNode;
}> = ({ id, title, description, children }) => (
  <section aria-labelledby={id} className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
    <h2 id={id} className="text-base font-bold text-[#142B4A]">
      {title}
    </h2>
    {description ? <p className="mt-1 text-sm leading-6 text-slate-500">{description}</p> : null}
    <div className="mt-4">{children}</div>
  </section>
);

export const FormError: React.FC<{ message: string }> = ({ message }) =>
  message ? (
    <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">
      {message}
    </p>
  ) : null;

/** Moves focus to the first field with an error, in page order. */
export function focusFirstError(errors: Record<string, string>, order: string[], prefix: string) {
  const key = order.find((k) => errors[k]);
  if (key) document.getElementById(`${prefix}-${key}`)?.focus();
}
