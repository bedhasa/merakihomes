import React, { useState } from 'react';
import { useTranslations } from 'next-intl';
import { postContact, ApiError } from '@shared/api';
import { ArrowRight, Mail, MessageSquareText, Phone, UserRound } from 'lucide-react';

export const ContactForm: React.FC = () => {
  const t = useTranslations('contact');
  const [form, setForm] = useState({ name: '', phone: '', email: '', message: '' });
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');
  const [error, setError] = useState('');
  const update = (key: keyof typeof form, value: string) =>
    setForm((current) => ({ ...current, [key]: value }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setState('sending');
    setError('');
    try {
      await postContact({ ...form, email: form.email || undefined });
      setState('sent');
      setForm({ name: '', phone: '', email: '', message: '' });
    } catch (err) {
      setState('error');
      setError(err instanceof ApiError ? err.message : t('errorGeneric'));
    }
  };

  return (
    <form onSubmit={submit} className="rounded-[1.75rem] border border-[#e9e4da] bg-white p-5 shadow-[0_18px_45px_rgba(16,42,67,.08)] dark:border-slate-700 dark:bg-[#14283b] sm:p-7 lg:p-8">
      {state === 'sent' && (
        <p
          role="status"
          className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900"
        >
          {t('success')}
        </p>
      )}
      {state === 'error' && (
        <p role="alert" className="mb-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          {error}
        </p>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="text-sm font-semibold text-[#102A43] dark:text-white">
          <span className="inline-flex items-center gap-2"><UserRound size={15} className="text-[#9b7a3a]" aria-hidden="true" />{t('nameLabel')}</span>
          <input
            required
            minLength={2}
            maxLength={120}
            autoComplete="name"
            value={form.name}
            onChange={(e) => update('name', e.target.value)}
            className="mt-2 h-12 w-full rounded-xl border border-slate-200 bg-[#FBF9F4] px-3 font-normal text-[#102A43] outline-none transition focus:border-[#D4A853] focus:ring-2 focus:ring-[#D4A853]/20 dark:border-slate-600 dark:bg-[#0b1724] dark:text-white"
          />
        </label>
        <label className="text-sm font-semibold text-[#102A43] dark:text-white">
          <span className="inline-flex items-center gap-2"><Phone size={15} className="text-[#9b7a3a]" aria-hidden="true" />{t('phoneLabel')}</span>
          <input
            required
            type="tel"
            autoComplete="tel"
            value={form.phone}
            onChange={(e) => update('phone', e.target.value)}
            className="mt-2 h-12 w-full rounded-xl border border-slate-200 bg-[#FBF9F4] px-3 font-normal text-[#102A43] outline-none transition focus:border-[#D4A853] focus:ring-2 focus:ring-[#D4A853]/20 dark:border-slate-600 dark:bg-[#0b1724] dark:text-white"
          />
        </label>
      </div>
      <label className="mt-4 block text-sm font-semibold text-[#102A43] dark:text-white">
        <span className="inline-flex items-center gap-2"><Mail size={15} className="text-[#9b7a3a]" aria-hidden="true" />{t('emailLabel')}</span>
        <input
          type="email"
          autoComplete="email"
          value={form.email}
          onChange={(e) => update('email', e.target.value)}
          className="mt-2 h-12 w-full rounded-xl border border-slate-200 bg-[#FBF9F4] px-3 font-normal text-[#102A43] outline-none transition focus:border-[#D4A853] focus:ring-2 focus:ring-[#D4A853]/20 dark:border-slate-600 dark:bg-[#0b1724] dark:text-white"
        />
      </label>
      <label className="mt-4 block text-sm font-semibold text-[#102A43] dark:text-white">
        <span className="inline-flex items-center gap-2"><MessageSquareText size={15} className="text-[#9b7a3a]" aria-hidden="true" />{t('messageLabel')}</span>
        <textarea
          required
          minLength={5}
          maxLength={3000}
          rows={4}
          value={form.message}
          onChange={(e) => update('message', e.target.value)}
          className="mt-2 w-full resize-y rounded-xl border border-slate-200 bg-[#FBF9F4] p-3 font-normal leading-6 text-[#102A43] outline-none transition focus:border-[#D4A853] focus:ring-2 focus:ring-[#D4A853]/20 dark:border-slate-600 dark:bg-[#0b1724] dark:text-white"
        />
      </label>
      <button disabled={state === 'sending'} className="mt-6 inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#102A43] px-6 py-3 text-sm font-bold text-white shadow-md transition hover:bg-[#173b5c] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4A853] focus-visible:ring-offset-2 disabled:cursor-wait disabled:opacity-60 dark:bg-[#D4A853] dark:text-[#102A43] dark:hover:bg-[#e3bd70]">
        {state === 'sending' ? t('sending') : t('send')}
        {state !== 'sending' && <ArrowRight size={16} aria-hidden="true" />}
      </button>
    </form>
  );
};
