import React, { useState } from 'react';
import { setManagementProfessionalAccount } from '@shared/api';
import { errorText, Field, inputClass, secondaryButton, toast } from '../catalogue/kit';

/** The mobile app sign-in for a professional. Moved here from the old Workers screen with the same fields and rules. */
export const ProfessionalSignIn: React.FC<{ workerId: string; currentPhone: string | null; onSaved: () => void }> = ({
  workerId,
  currentPhone,
  onSaved,
}) => {
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <section aria-labelledby="signin-heading" className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
      <h2 id="signin-heading" className="text-base font-bold text-[#142B4A]">
        Professional sign-in
      </h2>
      <p className="mt-1 text-sm leading-6 text-slate-500">
        {currentPhone
          ? `Signs in to the mobile app with ${currentPhone}. Saving here replaces that phone and password.`
          : 'No mobile app sign-in yet. Set a phone number and temporary password for the professional.'}
      </p>
      {error ? (
        <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-800">
          {error}
        </p>
      ) : null}
      <form
        className="mt-4 grid gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-start"
        onSubmit={(e) => {
          e.preventDefault();
          setBusy(true);
          setError('');
          void setManagementProfessionalAccount(workerId, { phone, password })
            .then(() => {
              toast('Professional sign-in saved.');
              setPhone('');
              setPassword('');
              onSaved();
            })
            .catch((err) => setError(errorText(err)))
            .finally(() => setBusy(false));
        }}
      >
        <Field label="Mobile sign-in phone" htmlFor="signin-phone">
          <input
            id="signin-phone"
            required
            value={phone}
            autoComplete="off"
            onChange={(e) => setPhone(e.target.value)}
            className={inputClass}
          />
        </Field>
        <Field label="Temporary password" htmlFor="signin-password" hint="At least 10 characters.">
          <input
            id="signin-password"
            required
            minLength={10}
            type="password"
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={inputClass}
          />
        </Field>
        <button disabled={busy} className={`${secondaryButton} sm:mt-[26px]`}>
          {busy ? 'Saving…' : 'Save sign-in'}
        </button>
      </form>
    </section>
  );
};
