import React, { useEffect, useMemo, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { saveWorkerHistory, saveWorkerTrainings, WorkerDocument, WorkerProfileDetail } from '@shared/api';
import {
  dangerTextButton,
  errorText,
  Field,
  inputClass,
  ReorderButtons,
  SaveBar,
  secondaryButton,
  toast,
  useUnsavedChanges,
} from '../catalogue/kit';
import {
  emptyHistoryRow,
  emptyTrainingRow,
  HistoryRow,
  historyPayload,
  historyRowsOf,
  MAX_ROWS,
  moveRow,
  TrainingRow,
  trainingPayload,
  trainingRowsOf,
  validateHistory,
  validateTrainings,
  withoutUid,
} from './historyForm';
import { apiFieldErrors, isDirty } from './workerForm';
import { DOCUMENT_TYPE_LABELS } from './documentLabels';
import { FormError, Section } from './workerUi';

const firstErrorId = (errors: Record<string, string>, prefix: string) => {
  const key = Object.keys(errors).find((k) => k.startsWith('entries.'));
  if (key) document.getElementById(`${prefix}-${key}`)?.focus();
};

const certificateLabel = (d: WorkerDocument) => `${d.originalFilename} (${d.status === 'pending' ? 'awaiting review' : d.status})`;

export const WorkHistoryTab: React.FC<{ workerId: string; detail: WorkerProfileDetail; onChanged: () => Promise<void> }> = ({
  workerId,
  detail,
  onChanged,
}) => {
  const historyKey = JSON.stringify(detail.workHistory);
  const trainingsKey = JSON.stringify(detail.trainings);
  const initialHistory = useMemo(() => historyRowsOf(JSON.parse(historyKey)), [historyKey]);
  const initialTrainings = useMemo(() => trainingRowsOf(JSON.parse(trainingsKey)), [trainingsKey]);
  const [history, setHistory] = useState<HistoryRow[]>(initialHistory);
  const [trainings, setTrainings] = useState<TrainingRow[]>(initialTrainings);
  const [historyErrors, setHistoryErrors] = useState<Record<string, string>>({});
  const [trainingErrors, setTrainingErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => setHistory(initialHistory), [initialHistory]);
  useEffect(() => setTrainings(initialTrainings), [initialTrainings]);

  const historyDirty = isDirty(withoutUid(history), withoutUid(initialHistory));
  const trainingsDirty = isDirty(withoutUid(trainings), withoutUid(initialTrainings));
  const dirty = historyDirty || trainingsDirty;
  useUnsavedChanges(dirty);

  const certificates = detail.documents.filter((d) => d.type === 'training_certificate');

  const editHistory = (index: number, patch: Partial<HistoryRow>) => {
    setHistory((rows) => rows.map((r, i) => (i === index ? { ...r, ...patch } : r)));
    setHistoryErrors((prev) => {
      const next = { ...prev };
      Object.keys(patch).forEach((k) => delete next[`entries.${index}.${k}`]);
      return next;
    });
  };
  const editTraining = (index: number, patch: Partial<TrainingRow>) => {
    setTrainings((rows) => rows.map((r, i) => (i === index ? { ...r, ...patch } : r)));
    setTrainingErrors((prev) => {
      const next = { ...prev };
      Object.keys(patch).forEach((k) => delete next[`entries.${index}.${k}`]);
      return next;
    });
  };
  // Errors are keyed by index, so they no longer line up after a row moves or goes. Clear them.
  const clearErrors = () => {
    setHistoryErrors({});
    setTrainingErrors({});
  };

  const save = async () => {
    const foundHistory = historyDirty ? validateHistory(history) : {};
    const foundTrainings = trainingsDirty ? validateTrainings(trainings) : {};
    setHistoryErrors(foundHistory);
    setTrainingErrors(foundTrainings);
    setFormError('');
    if (Object.keys(foundHistory).length) return firstErrorId(foundHistory, 'history');
    if (Object.keys(foundTrainings).length) return firstErrorId(foundTrainings, 'training');
    setBusy(true);
    // The two lists are separate calls. Run both, then refresh once so the page shows what was really saved.
    let failed = false;
    let historyFailed = false;
    if (historyDirty)
      try {
        await saveWorkerHistory(workerId, historyPayload(history));
      } catch (e) {
        failed = true;
        historyFailed = true;
        const fields = apiFieldErrors(e);
        setHistoryErrors(fields);
        setFormError(errorText(e));
        firstErrorId(fields, 'history');
      }
    if (trainingsDirty)
      try {
        await saveWorkerTrainings(workerId, trainingPayload(trainings));
      } catch (e) {
        failed = true;
        const fields = apiFieldErrors(e);
        setTrainingErrors(fields);
        setFormError(errorText(e));
        if (!historyFailed) firstErrorId(fields, 'training');
      }
    if (!failed) toast('Changes saved');
    try {
      await onChanged();
    } finally {
      setBusy(false);
    }
  };

  const discard = () => {
    setHistory(initialHistory);
    setTrainings(initialTrainings);
    clearErrors();
  };

  return (
    <div className="space-y-5">
      <FormError message={formError} />

      <Section
        id="history-work"
        title="Work history"
        description="Past jobs, in the order you want them listed. Referee details are private: only staff see them."
      >
        {history.length === 0 ? <p className="text-sm text-slate-500">No work history yet.</p> : null}
        <ol className="space-y-4">
          {history.map((row, i) => {
            const id = (field: string) => `history-entries.${i}.${field}`;
            const err = (field: string) => historyErrors[`entries.${i}.${field}`];
            return (
              <li key={row.uid} className="rounded-lg border border-slate-200 p-4">
                <div className="flex items-start gap-3">
                  <ReorderButtons
                    name={row.role.trim() || `work entry ${i + 1}`}
                    canUp={i > 0}
                    canDown={i < history.length - 1}
                    onMove={(d) => {
                      setHistory((rows) => moveRow(rows, i, d));
                      clearErrors();
                    }}
                  />
                  <div className="grid min-w-0 flex-1 gap-4 sm:grid-cols-2">
                    <Field label="Role" htmlFor={id('role')} error={err('role')}>
                      <input
                        id={id('role')}
                        value={row.role}
                        aria-invalid={Boolean(err('role'))}
                        onChange={(e) => editHistory(i, { role: e.target.value })}
                        autoComplete="off"
                        placeholder="e.g. Housekeeper"
                        className={inputClass}
                      />
                    </Field>
                    <Field label="Employer" htmlFor={id('employer')} error={err('employer')} optional>
                      <input
                        id={id('employer')}
                        value={row.employer}
                        aria-invalid={Boolean(err('employer'))}
                        onChange={(e) => editHistory(i, { employer: e.target.value })}
                        autoComplete="off"
                        className={inputClass}
                      />
                    </Field>
                    <Field label="Started" htmlFor={id('startedOn')} error={err('startedOn')} optional>
                      <input
                        id={id('startedOn')}
                        type="date"
                        value={row.startedOn}
                        aria-invalid={Boolean(err('startedOn'))}
                        onChange={(e) => editHistory(i, { startedOn: e.target.value })}
                        className={inputClass}
                      />
                    </Field>
                    <Field label="Ended" htmlFor={id('endedOn')} error={err('endedOn')} optional hint="Leave blank if it is the current job.">
                      <input
                        id={id('endedOn')}
                        type="date"
                        value={row.endedOn}
                        min={row.startedOn || undefined}
                        aria-invalid={Boolean(err('endedOn'))}
                        onChange={(e) => editHistory(i, { endedOn: e.target.value })}
                        className={inputClass}
                      />
                    </Field>
                    <Field label="Referee name (staff only)" htmlFor={id('refereeName')} error={err('refereeName')} optional>
                      <input
                        id={id('refereeName')}
                        value={row.refereeName}
                        aria-invalid={Boolean(err('refereeName'))}
                        onChange={(e) => editHistory(i, { refereeName: e.target.value })}
                        autoComplete="off"
                        className={inputClass}
                      />
                    </Field>
                    <Field label="Referee phone (staff only)" htmlFor={id('refereePhone')} error={err('refereePhone')} optional>
                      <input
                        id={id('refereePhone')}
                        type="tel"
                        value={row.refereePhone}
                        aria-invalid={Boolean(err('refereePhone'))}
                        onChange={(e) => editHistory(i, { refereePhone: e.target.value })}
                        autoComplete="off"
                        className={inputClass}
                      />
                    </Field>
                  </div>
                </div>
                <div className="mt-3 flex justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      setHistory((rows) => rows.filter((_, n) => n !== i));
                      clearErrors();
                    }}
                    className={dangerTextButton}
                  >
                    <Trash2 size={16} aria-hidden />
                    Remove {row.role.trim() || `entry ${i + 1}`}
                  </button>
                </div>
              </li>
            );
          })}
        </ol>
        <div className="mt-4">
          <button
            type="button"
            disabled={history.length >= MAX_ROWS}
            onClick={() => setHistory((rows) => [...rows, emptyHistoryRow()])}
            className={secondaryButton}
          >
            <Plus size={16} aria-hidden />
            Add work entry
          </button>
          {history.length >= MAX_ROWS ? <p className="mt-2 text-xs text-slate-500">The limit is {MAX_ROWS} entries.</p> : null}
        </div>
      </Section>

      <Section
        id="history-trainings"
        title="Trainings"
        description="Courses and certificates. Link a training certificate once it is uploaded in the Documents tab."
      >
        {trainings.length === 0 ? <p className="text-sm text-slate-500">No trainings yet.</p> : null}
        <ol className="space-y-4">
          {trainings.map((row, i) => {
            const id = (field: string) => `training-entries.${i}.${field}`;
            const err = (field: string) => trainingErrors[`entries.${i}.${field}`];
            const known = certificates.some((c) => c.id === row.documentId);
            return (
              <li key={row.uid} className="rounded-lg border border-slate-200 p-4">
                <div className="flex items-start gap-3">
                  <ReorderButtons
                    name={row.name.trim() || `training ${i + 1}`}
                    canUp={i > 0}
                    canDown={i < trainings.length - 1}
                    onMove={(d) => {
                      setTrainings((rows) => moveRow(rows, i, d));
                      clearErrors();
                    }}
                  />
                  <div className="grid min-w-0 flex-1 gap-4 sm:grid-cols-2">
                    <Field label="Training" htmlFor={id('name')} error={err('name')}>
                      <input
                        id={id('name')}
                        value={row.name}
                        aria-invalid={Boolean(err('name'))}
                        onChange={(e) => editTraining(i, { name: e.target.value })}
                        autoComplete="off"
                        placeholder="e.g. Food hygiene course"
                        className={inputClass}
                      />
                    </Field>
                    <Field label="Issued by" htmlFor={id('issuer')} error={err('issuer')} optional>
                      <input
                        id={id('issuer')}
                        value={row.issuer}
                        aria-invalid={Boolean(err('issuer'))}
                        onChange={(e) => editTraining(i, { issuer: e.target.value })}
                        autoComplete="off"
                        className={inputClass}
                      />
                    </Field>
                    <Field label="Year" htmlFor={id('year')} error={err('year')} optional>
                      <input
                        id={id('year')}
                        inputMode="numeric"
                        value={row.year}
                        aria-invalid={Boolean(err('year'))}
                        onChange={(e) => editTraining(i, { year: e.target.value })}
                        autoComplete="off"
                        placeholder="2024"
                        className={inputClass}
                      />
                    </Field>
                    <Field label="Certificate" htmlFor={id('documentId')} error={err('documentId')} optional>
                      <select
                        id={id('documentId')}
                        value={row.documentId}
                        aria-invalid={Boolean(err('documentId'))}
                        onChange={(e) => editTraining(i, { documentId: e.target.value })}
                        className={inputClass}
                      >
                        <option value="">None linked</option>
                        {row.documentId && !known ? <option value={row.documentId}>Linked certificate</option> : null}
                        {certificates.map((c) => (
                          <option key={c.id} value={c.id}>
                            {certificateLabel(c)}
                          </option>
                        ))}
                      </select>
                      {certificates.length === 0 ? (
                        <p className="mt-1.5 text-xs text-slate-500">
                          No {DOCUMENT_TYPE_LABELS.training_certificate.toLowerCase()} uploaded yet.
                        </p>
                      ) : null}
                    </Field>
                  </div>
                </div>
                <div className="mt-3 flex justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      setTrainings((rows) => rows.filter((_, n) => n !== i));
                      clearErrors();
                    }}
                    className={dangerTextButton}
                  >
                    <Trash2 size={16} aria-hidden />
                    Remove {row.name.trim() || `training ${i + 1}`}
                  </button>
                </div>
              </li>
            );
          })}
        </ol>
        <div className="mt-4">
          <button
            type="button"
            disabled={trainings.length >= MAX_ROWS}
            onClick={() => setTrainings((rows) => [...rows, emptyTrainingRow()])}
            className={secondaryButton}
          >
            <Plus size={16} aria-hidden />
            Add training
          </button>
        </div>
      </Section>

      <SaveBar visible={dirty} busy={busy} onDiscard={discard} onSave={() => void save()} />
    </div>
  );
};
