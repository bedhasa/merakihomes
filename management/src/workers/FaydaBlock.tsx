import React, { useEffect, useState } from 'react';
import { BadgeCheck, Eye, EyeOff } from 'lucide-react';
import { revealWorkerFayda, setWorkerFayda, verifyWorkerFayda } from '@shared/api';
import { ConfirmDialog } from '../ConfirmDialog';
import { errorText, Field, inputClass, primaryButton, secondaryButton, toast, useUnsavedChanges } from '../catalogue/kit';
import { apiFieldErrors } from './workerForm';
import { formatDate } from './workerLabels';

const FORMAT_MESSAGE = 'Enter the 12-digit FIN or 16-digit FAN from the Fayda card.';
const AUTO_HIDE_MS = 60_000;

const groupDigits = (digits: string) => digits.replace(/(\d{4})(?=\d)/g, '$1 ');
const maskOf = (last4: string) => `•••• •••• ${last4}`;

/**
 * The Fayda national ID. The list and the page only ever know the last four digits. The full number comes from
 * the audited reveal call and lives in this component's state alone: never in the URL, storage or logs, and it is
 * gone when the page unmounts.
 */
export const FaydaBlock: React.FC<{
  workerId: string;
  last4: string | null;
  verifiedAt: string | null;
  verifiedBy: string | null;
  hasFrontScan: boolean;
  onChanged: () => Promise<void>;
}> = ({ workerId, last4, verifiedAt, verifiedBy, hasFrontScan, onChanged }) => {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const [draftError, setDraftError] = useState('');
  const [saving, setSaving] = useState(false);
  const [revealed, setRevealed] = useState<string | null>(null);
  const [confirmReveal, setConfirmReveal] = useState(false);
  const [revealing, setRevealing] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [verifyError, setVerifyError] = useState('');
  useUnsavedChanges(draft.trim() !== '');

  // Never leave the full number on screen for long, and drop it when the number changes.
  useEffect(() => {
    if (revealed === null) return;
    const t = window.setTimeout(() => setRevealed(null), AUTO_HIDE_MS);
    return () => window.clearTimeout(t);
  }, [revealed]);
  useEffect(() => setRevealed(null), [last4]);

  const showInput = !last4 || editing;

  const saveNumber = async () => {
    const digits = draft.replace(/[\s-]/g, '');
    if (!/^(\d{12}|\d{16})$/.test(digits)) {
      setDraftError(FORMAT_MESSAGE);
      return;
    }
    setSaving(true);
    setDraftError('');
    try {
      await setWorkerFayda(workerId, digits);
      setDraft('');
      setEditing(false);
      setRevealed(null);
      toast('Fayda number saved. It needs to be verified again.');
      await onChanged();
    } catch (e) {
      setDraftError(apiFieldErrors(e).number || errorText(e));
    } finally {
      setSaving(false);
    }
  };

  const reveal = async () => {
    setRevealing(true);
    try {
      setRevealed(await revealWorkerFayda(workerId));
      setConfirmReveal(false);
    } catch (e) {
      setConfirmReveal(false);
      toast(errorText(e), 'error');
    } finally {
      setRevealing(false);
    }
  };

  const verify = async () => {
    setVerifying(true);
    setVerifyError('');
    try {
      await verifyWorkerFayda(workerId);
      toast('Fayda ID marked as verified');
      await onChanged();
    } catch (e) {
      setVerifyError(errorText(e));
    } finally {
      setVerifying(false);
    }
  };

  return (
    <section aria-labelledby="fayda-heading" className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
      <h2 id="fayda-heading" className="text-base font-bold text-[#142B4A]">
        Fayda national ID
      </h2>
      <p className="mt-1 text-sm leading-6 text-slate-500">
        Stored encrypted. Only the last four digits are shown unless you reveal the number, and every reveal is logged.
      </p>

      {last4 ? (
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <p className="font-mono text-lg font-semibold tracking-wide text-[#142B4A]" aria-label={`Fayda number ending ${last4}`}>
            {revealed ? groupDigits(revealed) : maskOf(last4)}
          </p>
          {revealed ? (
            <button type="button" onClick={() => setRevealed(null)} className={secondaryButton}>
              <EyeOff size={16} aria-hidden />
              Hide
            </button>
          ) : (
            <button type="button" onClick={() => setConfirmReveal(true)} className={secondaryButton}>
              <Eye size={16} aria-hidden />
              Reveal
            </button>
          )}
          {!editing ? (
            <button type="button" onClick={() => setEditing(true)} className={secondaryButton}>
              Change number
            </button>
          ) : null}
        </div>
      ) : null}

      {showInput ? (
        <div className="mt-4 max-w-md">
          <Field
            label={last4 ? 'New Fayda number' : 'Fayda number'}
            htmlFor="fayda-number"
            error={draftError}
            hint={
              last4
                ? 'Saving a new number clears the verification, so it has to be verified again.'
                : '12-digit FIN or 16-digit FAN, as printed on the card.'
            }
          >
            <input
              id="fayda-number"
              value={draft}
              inputMode="numeric"
              autoComplete="off"
              spellCheck={false}
              placeholder="0000 0000 0000"
              aria-invalid={Boolean(draftError)}
              onChange={(e) => {
                setDraft(e.target.value);
                setDraftError('');
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  void saveNumber();
                }
              }}
              className={inputClass}
            />
          </Field>
          <div className="mt-3 flex gap-2">
            <button type="button" disabled={saving || !draft.trim()} onClick={() => void saveNumber()} className={primaryButton}>
              {saving ? 'Saving…' : 'Save number'}
            </button>
            {editing ? (
              <button
                type="button"
                disabled={saving}
                onClick={() => {
                  setEditing(false);
                  setDraft('');
                  setDraftError('');
                }}
                className={secondaryButton}
              >
                Cancel
              </button>
            ) : null}
          </div>
        </div>
      ) : null}

      {last4 ? (
        <div className="mt-5 border-t border-slate-100 pt-4">
          {verifiedAt ? (
            <p className="flex flex-wrap items-center gap-2 text-sm text-emerald-800">
              <BadgeCheck size={18} aria-hidden />
              <span>
                Verified{verifiedBy ? ` by ${verifiedBy}` : ''} on {formatDate(verifiedAt)}
              </span>
            </p>
          ) : (
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={verifying || !hasFrontScan || editing}
                onClick={() => void verify()}
                className={primaryButton}
              >
                {verifying ? 'Verifying…' : 'Mark verified'}
              </button>
              <p className="text-sm text-slate-500">
                {hasFrontScan
                  ? 'Check the number against the card, then mark it verified.'
                  : 'Upload the front of the Fayda card in the Documents tab before verifying.'}
              </p>
            </div>
          )}
          {verifyError ? (
            <p role="alert" className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-800">
              {verifyError}
            </p>
          ) : null}
        </div>
      ) : null}

      <ConfirmDialog
        open={confirmReveal}
        title="Reveal the Fayda number?"
        body={
          <>
            <p>This is logged.</p>
            <p className="mt-2">Your name and the time are recorded against this worker. The number hides again after a minute.</p>
          </>
        }
        confirmLabel="Reveal number"
        busy={revealing}
        busyLabel="Revealing…"
        onCancel={() => setConfirmReveal(false)}
        onConfirm={() => void reveal()}
      />
    </section>
  );
};
