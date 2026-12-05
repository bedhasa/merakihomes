import React, { useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { getManagementServiceQuestions, ManagementQuestion, saveManagementServiceQuestions } from '@shared/api';
import {
  EmptyState,
  errorText,
  Field,
  inputClass,
  ListSkeleton,
  LoadError,
  primaryButton,
  ReorderButtons,
  SaveBar,
  secondaryButton,
  textareaClass,
  toast,
  useUnsavedChanges,
} from './catalogue/kit';

// Choices are edited as one line each; `choicesText` keeps what the person typed (blank lines included).
type Draft = ManagementQuestion & { choicesText: string };

const ANSWER_TYPES: Array<[ManagementQuestion['answerType'], string]> = [
  ['short_text', 'Short text'],
  ['number', 'Number'],
  ['select', 'Pick from a list'],
  ['yes_no', 'Yes or no'],
];

const toDraft = (q: ManagementQuestion): Draft => ({ ...q, choicesText: q.options.map((o) => o.label).join('\n') });

const optionsFrom = (text: string) => {
  const seen = new Set<string>();
  return text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((label) => {
      const base = label.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || 'choice';
      let value = base.slice(0, 70);
      for (let n = 2; seen.has(value); n++) value = `${base.slice(0, 70)}_${n}`;
      seen.add(value);
      return { value, label };
    });
};

const newDraft = (): Draft => ({
  key: `q_${Math.random().toString(36).slice(2, 10)}`,
  label: '',
  answerType: 'short_text',
  required: false,
  displayOrder: 0,
  options: [],
  choicesText: '',
});

const serialize = (rows: Draft[]) =>
  JSON.stringify(rows.map(({ key, label, answerType, required, choicesText }) => [key, label, answerType, required, choicesText]));

export const ServiceQuestions: React.FC<{ serviceId: string; onCountChange: (count: number) => void }> = ({
  serviceId,
  onCountChange,
}) => {
  const [saved, setSaved] = useState<Draft[]>([]);
  const [rows, setRows] = useState<Draft[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [loadError, setLoadError] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  const load = () =>
    getManagementServiceQuestions(serviceId)
      .then((list) => {
        const drafts = list.map(toDraft);
        setSaved(drafts);
        setRows(drafts);
        setStatus('ready');
        onCountChange(list.length);
      })
      .catch((e) => {
        setLoadError(errorText(e));
        setStatus('error');
      });
  useEffect(() => {
    void load();
  }, [serviceId]);

  const dirty = serialize(rows) !== serialize(saved);
  useUnsavedChanges(dirty);

  const update = (key: string, patch: Partial<Draft>) => {
    setRows((current) => current.map((q) => (q.key === key ? { ...q, ...patch } : q)));
    setErrors((prev) => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };
  const move = (index: number, direction: -1 | 1) =>
    setRows((current) => {
      const next = [...current];
      const [item] = next.splice(index, 1);
      next.splice(index + direction, 0, item);
      return next;
    });
  const add = () => {
    const draft = newDraft();
    setRows((current) => [...current, draft]);
    window.setTimeout(() => document.getElementById(`question-${draft.key}`)?.focus(), 30);
  };

  const save = async () => {
    const found: Record<string, string> = {};
    for (const q of rows) {
      if (q.label.trim().length < 2) found[q.key] = 'Write the question customers will see.';
      else if (q.answerType === 'select' && optionsFrom(q.choicesText).length < 2)
        found[q.key] = 'Add at least two choices, one per line.';
    }
    setErrors(found);
    if (Object.keys(found).length) {
      toast('Fix the highlighted questions before saving.', 'error');
      return;
    }
    setBusy(true);
    try {
      await saveManagementServiceQuestions(
        serviceId,
        rows.map((q, index) => ({
          key: q.key,
          label: q.label.trim(),
          answerType: q.answerType,
          required: q.required,
          displayOrder: index,
          options: q.answerType === 'select' ? optionsFrom(q.choicesText) : [],
        })),
      );
      toast('Booking questions saved. New bookings will use them.');
      await load();
    } catch (e) {
      toast(errorText(e), 'error');
    } finally {
      setBusy(false);
    }
  };

  if (status === 'loading') return <ListSkeleton rows={2} />;
  if (status === 'error') return <LoadError message={loadError} onRetry={() => void load()} />;

  return (
    <section>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <p className="max-w-xl text-sm leading-6 text-slate-500">
          Questions customers answer when they book, such as the number of rooms. Changes apply to new bookings
          only.
        </p>
        {rows.length ? (
          <button type="button" onClick={add} className={secondaryButton}>
            <Plus size={16} aria-hidden />
            Add question
          </button>
        ) : null}
      </div>
      {!rows.length ? (
        <EmptyState
          title="No booking questions"
          body="Customers can book without answering anything extra. Add questions if you need details before the visit."
          action={
            <button type="button" onClick={add} className={primaryButton}>
              <Plus size={16} aria-hidden />
              Add question
            </button>
          }
        />
      ) : (
        <ol className="space-y-3">
          {rows.map((q, index) => (
            <li
              key={q.key}
              className={`flex gap-3 rounded-xl border bg-white p-4 ${errors[q.key] ? 'border-red-300' : 'border-slate-200'}`}
            >
              <div className="flex flex-col items-center gap-1 pt-1">
                <span className="text-xs font-semibold text-slate-400" aria-hidden>
                  {index + 1}
                </span>
                <ReorderButtons
                  name={q.label || `question ${index + 1}`}
                  canUp={index > 0}
                  canDown={index < rows.length - 1}
                  onMove={(d) => move(index, d)}
                />
              </div>
              <div className="grid min-w-0 flex-1 gap-4 sm:grid-cols-[minmax(0,1fr)_200px]">
                <Field label="Question" htmlFor={`question-${q.key}`} error={errors[q.key]}>
                  <input
                    id={`question-${q.key}`}
                    value={q.label}
                    aria-invalid={Boolean(errors[q.key])}
                    placeholder="e.g. How many bedrooms?"
                    onChange={(e) => update(q.key, { label: e.target.value })}
                    className={inputClass}
                  />
                </Field>
                <Field label="Answer type" htmlFor={`type-${q.key}`}>
                  <select
                    id={`type-${q.key}`}
                    value={q.answerType}
                    onChange={(e) => update(q.key, { answerType: e.target.value as Draft['answerType'] })}
                    className={inputClass}
                  >
                    {ANSWER_TYPES.map(([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                    {q.answerType === 'photo' ? <option value="photo">Photo</option> : null}
                  </select>
                </Field>
                {q.answerType === 'select' ? (
                  <Field
                    label="Choices"
                    htmlFor={`choices-${q.key}`}
                    hint="One choice per line."
                    className="sm:col-span-2"
                  >
                    <textarea
                      id={`choices-${q.key}`}
                      rows={3}
                      value={q.choicesText}
                      placeholder={'1 bedroom\n2 bedrooms\n3 or more'}
                      onChange={(e) => update(q.key, { choicesText: e.target.value })}
                      className={textareaClass}
                    />
                  </Field>
                ) : null}
                <label className="flex items-center gap-2 text-sm text-slate-700">
                  <input
                    type="checkbox"
                    checked={q.required}
                    onChange={(e) => update(q.key, { required: e.target.checked })}
                    className="h-4 w-4 accent-[#142B4A]"
                  />
                  Customers must answer
                </label>
              </div>
              <button
                type="button"
                aria-label={`Remove ${q.label || `question ${index + 1}`}`}
                onClick={() => setRows((current) => current.filter((item) => item.key !== q.key))}
                className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-slate-400 transition hover:bg-red-50 hover:text-[#B42318] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-300"
              >
                <Trash2 size={16} />
              </button>
            </li>
          ))}
        </ol>
      )}
      <SaveBar
        visible={dirty}
        busy={busy}
        onDiscard={() => {
          setRows(saved);
          setErrors({});
        }}
        onSave={() => void save()}
        saveLabel="Save questions"
      />
    </section>
  );
};
