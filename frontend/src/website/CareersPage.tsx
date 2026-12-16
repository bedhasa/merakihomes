'use client';

import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  BriefcaseBusiness,
  CheckCircle2,
  MapPin,
  Send,
} from 'lucide-react';
import {
  ApiError,
  CareerJob,
  getPublicCareerJobs,
  submitCareerApplication,
} from '@shared/api';
import { ADDIS_SUB_CITIES } from '@shared/addisSubCities';

const textInput =
  'mt-2 h-12 w-full rounded-xl border border-slate-200 bg-[#FBF9F4] px-3 text-sm text-[#102A43] outline-none transition placeholder:text-slate-400 focus:border-[#D4A853] focus:ring-2 focus:ring-[#D4A853]/20 dark:border-slate-600 dark:bg-[#0b1724] dark:text-white';

export const CareersPage: React.FC = () => {
  const [jobs, setJobs] = useState<CareerJob[]>([]);
  const [selected, setSelected] = useState<CareerJob | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [success, setSuccess] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [subCity, setSubCity] = useState('');
  const [answers, setAnswers] = useState<Record<string, string>>({});

  useEffect(() => {
    let active = true;
    void getPublicCareerJobs()
      .then((rows) => {
        if (active) setJobs(rows);
      })
      .catch((err) => {
        if (active) {
          setError(
            err instanceof ApiError
              ? err.message
              : 'Career listings could not be loaded. Please try again.',
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const apply = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!selected || busy) return;
    setBusy(true);
    setError('');
    setSuccess('');
    try {
      const result = await submitCareerApplication(selected.slug, {
        fullName,
        phone,
        subCity,
        answers,
      });
      setSuccess(result.message);
      setFullName('');
      setPhone('');
      setSubCity('');
      setAnswers({});
      setSelected(null);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Your application could not be submitted. Please try again.',
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="bg-[#FBF9F4] px-5 py-12 text-[#102A43] transition-colors duration-500 dark:bg-[#0b1724] dark:text-white sm:py-16 lg:px-8 lg:py-20">
      <div className="mx-auto max-w-7xl">
        <header className="relative isolate overflow-hidden rounded-[2rem] bg-[#102A43] px-6 py-9 text-white shadow-xl shadow-[#102A43]/15 sm:px-10 sm:py-12 lg:px-14">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-20 -top-32 -z-10 h-80 w-80 rounded-full border-[2.5rem] border-[#D4A853]/15"
          />
          <div className="grid items-center gap-7 md:grid-cols-[1fr_auto] md:gap-12">
            <div className="max-w-3xl">
              <p className="inline-flex items-center gap-3 text-xs font-bold uppercase tracking-[.2em] text-[#edca7d]">
                <span aria-hidden="true" className="h-[3px] w-10 rounded-full bg-[#D4A853]" />
                Careers at Meraki Services
              </p>
              <h1 className="mt-4 text-3xl font-bold leading-tight tracking-tight sm:text-4xl lg:text-5xl">
                Make a difference in the homes and lives we serve.
              </h1>
              <p className="mt-4 max-w-2xl text-base leading-7 text-white/75 sm:text-lg sm:leading-8">
                Join a thoughtful team building dependable home services across Addis Ababa.
                Explore current opportunities below.
              </p>
            </div>
            <div
              aria-hidden="true"
              className="hidden h-28 w-28 place-items-center rounded-[2rem] border border-white/15 bg-white/10 text-[#edca7d] md:grid"
            >
              <BriefcaseBusiness size={48} strokeWidth={1.5} />
            </div>
          </div>
        </header>

        {success && (
          <div
            role="status"
            className="mt-6 flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900"
          >
            <CheckCircle2 size={19} className="mt-0.5 shrink-0" aria-hidden="true" />
            <p>{success} Thank you for your interest in Meraki Services.</p>
          </div>
        )}
        {error && (
          <p role="alert" className="mt-6 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
            {error}
          </p>
        )}

        <div className="mt-10 sm:mt-12">
          <div className="mb-5 flex items-end justify-between gap-4">
            <div>
              <p className="inline-flex items-center gap-3 text-xs font-bold uppercase tracking-[.2em] text-[#80601f] dark:text-[#e9c477]">
                <span aria-hidden="true" className="h-[3px] w-9 rounded-full bg-[#D4A853]" />
                Open roles
              </p>
              <h2 className="mt-3 text-2xl font-bold tracking-tight text-[#102A43] dark:text-white sm:text-3xl">
                Find your next opportunity
              </h2>
            </div>
            <span className="hidden rounded-full bg-[#D4A853]/15 px-4 py-2 text-sm font-semibold text-[#76571F] dark:text-[#edca7d] sm:inline-flex">
              {jobs.length} {jobs.length === 1 ? 'position' : 'positions'}
            </span>
          </div>

          {loading ? (
            <p
              role="status"
              className="rounded-[1.5rem] border border-[#e9e4da] bg-white p-6 text-sm text-slate-500 dark:border-slate-700 dark:bg-[#14283b] dark:text-slate-300"
            >
              Loading current opportunities…
            </p>
          ) : jobs.length === 0 ? (
            <div className="rounded-[1.5rem] border border-[#e9e4da] bg-white px-6 py-12 text-center shadow-sm dark:border-slate-700 dark:bg-[#14283b]">
              <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-[#D4A853]/15 text-[#76571F] dark:text-[#edca7d]">
                <BriefcaseBusiness size={23} aria-hidden="true" />
              </span>
              <h3 className="mt-4 text-lg font-bold text-[#102A43] dark:text-white">
                No open positions right now
              </h3>
              <p className="mt-2 text-sm text-slate-500 dark:text-slate-300">
                Please check back soon for new opportunities.
              </p>
            </div>
          ) : (
            <div className="grid gap-5 md:grid-cols-2">
              {jobs.map((job) => (
                <article
                  key={job.id}
                  className={`flex h-full flex-col rounded-[1.5rem] border bg-white p-5 shadow-[0_12px_32px_rgba(16,42,67,.06)] transition dark:bg-[#14283b] sm:p-6 ${
                    selected?.id === job.id
                      ? 'border-[#D4A853] ring-2 ring-[#D4A853]/20 dark:border-[#D4A853]'
                      : 'border-[#e9e4da] hover:border-[#D4A853]/60 dark:border-slate-700'
                  }`}
                >
                  <div className="flex items-start gap-4">
                    <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-[#D4A853]/15 text-[#76571F] dark:text-[#edca7d]">
                      <BriefcaseBusiness size={20} aria-hidden="true" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <h3 className="text-lg font-bold leading-snug text-[#102A43] dark:text-white">
                        {job.title}
                      </h3>
                      {(job.department || job.employmentType) && (
                        <p className="mt-1 text-sm text-slate-500 dark:text-slate-300">
                          {[job.department, job.employmentType].filter(Boolean).join(' · ')}
                        </p>
                      )}
                      {(job.subCity || job.city) && (
                        <p className="mt-2 inline-flex items-center gap-1.5 text-sm text-slate-500 dark:text-slate-300">
                          <MapPin size={14} aria-hidden="true" />
                          {[job.subCity, job.city].filter(Boolean).join(', ')}
                        </p>
                      )}
                    </div>
                  </div>
                  <p className="mt-5 flex-1 whitespace-pre-line text-sm leading-6 text-slate-600 dark:text-slate-300">
                    {job.description}
                  </p>
                  {job.requirements && (
                    <div className="mt-5 border-t border-slate-100 pt-4 dark:border-slate-700">
                      <h4 className="text-xs font-bold uppercase tracking-[.12em] text-[#80601f] dark:text-[#e9c477]">
                        What we’re looking for
                      </h4>
                      <p className="mt-2 whitespace-pre-line text-sm leading-6 text-slate-600 dark:text-slate-300">
                        {job.requirements}
                      </p>
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setSelected(selected?.id === job.id ? null : job);
                      setAnswers({});
                      setError('');
                    }}
                    className="mt-6 inline-flex min-h-11 w-fit items-center justify-center gap-2 rounded-xl bg-[#102A43] px-5 text-sm font-bold text-white transition hover:bg-[#173b5c] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4A853] focus-visible:ring-offset-2 dark:bg-[#D4A853] dark:text-[#102A43] dark:hover:bg-[#e3bd70]"
                  >
                    {selected?.id === job.id ? 'Close application' : 'Apply for this role'}
                    <ArrowRight size={16} aria-hidden="true" />
                  </button>
                </article>
              ))}
            </div>
          )}
        </div>

        {selected && (
          <section
            className="mt-8 rounded-[1.75rem] border border-[#e9e4da] bg-white p-5 shadow-[0_18px_45px_rgba(16,42,67,.07)] dark:border-slate-700 dark:bg-[#14283b] sm:p-7 lg:p-8"
            aria-labelledby="application-title"
          >
            <div className="border-b border-slate-100 pb-5 dark:border-slate-700">
              <p className="inline-flex items-center gap-3 text-xs font-bold uppercase tracking-[.2em] text-[#80601f] dark:text-[#e9c477]">
                <span aria-hidden="true" className="h-[3px] w-9 rounded-full bg-[#D4A853]" />
                Application
              </p>
              <h2 id="application-title" className="mt-3 text-xl font-bold text-[#102A43] dark:text-white sm:text-2xl">
                {selected.title}
              </h2>
              <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-300">
                Your name, active phone number, and location help our team follow up.
              </p>
            </div>
            <form onSubmit={apply} className="mt-6 grid gap-4 sm:grid-cols-2">
              <label className="text-sm font-semibold text-[#102A43] dark:text-white">
                Full name
                <input
                  required
                  minLength={2}
                  maxLength={120}
                  autoComplete="name"
                  value={fullName}
                  onChange={(event) => setFullName(event.target.value)}
                  className={textInput}
                />
              </label>
              <label className="text-sm font-semibold text-[#102A43] dark:text-white">
                Active phone number
                <input
                  required
                  type="tel"
                  minLength={9}
                  maxLength={24}
                  autoComplete="tel"
                  value={phone}
                  onChange={(event) => setPhone(event.target.value)}
                  placeholder="+251 9…"
                  className={textInput}
                />
              </label>
              <label className="text-sm font-semibold text-[#102A43] dark:text-white">
                Sub-city
                <select
                  required
                  value={subCity}
                  onChange={(event) => setSubCity(event.target.value)}
                  className={textInput}
                >
                  <option value="">Choose your sub-city</option>
                  {ADDIS_SUB_CITIES.map((item) => (
                    <option key={item}>{item}</option>
                  ))}
                </select>
              </label>
              {selected.applicationFields.map((field) => (
                <label key={field.id} className="text-sm font-semibold text-[#102A43] dark:text-white">
                  {field.label}
                  {field.required && <span className="ml-1 text-red-600">*</span>}
                  {field.type === 'textarea' ? (
                    <textarea
                      required={field.required}
                      maxLength={4000}
                      rows={3}
                      value={answers[field.id] || ''}
                      onChange={(event) =>
                        setAnswers((current) => ({ ...current, [field.id]: event.target.value }))
                      }
                      className="mt-2 w-full rounded-xl border border-slate-200 bg-[#FBF9F4] p-3 text-sm font-normal leading-6 text-[#102A43] outline-none focus:border-[#D4A853] focus:ring-2 focus:ring-[#D4A853]/20 dark:border-slate-600 dark:bg-[#0b1724] dark:text-white"
                    />
                  ) : field.type === 'select' ? (
                    <select
                      required={field.required}
                      value={answers[field.id] || ''}
                      onChange={(event) =>
                        setAnswers((current) => ({ ...current, [field.id]: event.target.value }))
                      }
                      className={textInput}
                    >
                      <option value="">Choose an option</option>
                      {field.options.map((option) => (
                        <option key={option}>{option}</option>
                      ))}
                    </select>
                  ) : (
                    <input
                      required={field.required}
                      type={field.type}
                      maxLength={field.type === 'number' ? 30 : 4000}
                      value={answers[field.id] || ''}
                      onChange={(event) =>
                        setAnswers((current) => ({ ...current, [field.id]: event.target.value }))
                      }
                      className={textInput}
                    />
                  )}
                </label>
              ))}
              <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
                <button
                  disabled={busy}
                  className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-[#102A43] px-5 text-sm font-bold text-white transition hover:bg-[#173b5c] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4A853] focus-visible:ring-offset-2 disabled:cursor-wait disabled:opacity-60 dark:bg-[#D4A853] dark:text-[#102A43] dark:hover:bg-[#e3bd70]"
                >
                  <Send size={15} aria-hidden="true" />
                  {busy ? 'Submitting…' : 'Submit application'}
                </button>
                <p className="text-xs leading-5 text-slate-500 dark:text-slate-300">
                  Your details will only be used to review your application.
                </p>
              </div>
            </form>
          </section>
        )}
      </div>
    </section>
  );
};
