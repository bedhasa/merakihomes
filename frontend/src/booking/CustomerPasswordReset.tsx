'use client';

import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, Check, Eye, EyeOff } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { ApiError, completeCustomerPasswordReset, requestCustomerPasswordReset } from '@shared/api';
import { Link } from '../i18n/navigation';
import { BrandMark } from '../website/home/BrandMark';

const input =
  'mt-2 h-12 w-full rounded-md border border-slate-300 px-3 text-sm focus:border-[#102A43] focus:outline-none focus:ring-2 focus:ring-[#D4A853]/30';

function ResetCard({ children }: { children: React.ReactNode }) {
  const t = useTranslations('auth');
  return (
    <main className="flex min-h-[calc(100vh-4rem)] items-start justify-center bg-[#F7F8FA] px-4 py-8 sm:items-center sm:px-6 sm:py-12">
      <section className="mx-auto w-full max-w-[460px] rounded-[22px] border border-slate-200 bg-white px-5 py-6 shadow-[0_20px_60px_-34px_rgba(16,42,67,0.4)] sm:px-8 sm:py-8">
        <div className="flex min-h-[60px] items-center justify-between gap-3">
          <BrandMark />
          <Link href="/login" className="shrink-0 text-xs font-medium text-slate-500 underline-offset-2 hover:text-[#102A43] hover:underline">
            {t('resetBackToSignIn')}
          </Link>
        </div>
        {children}
      </section>
    </main>
  );
}

export function ForgotPasswordPage() {
  const t = useTranslations('auth');
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await requestCustomerPasswordReset(email.trim());
      setSent(true);
    } catch (err) {
      if (err instanceof ApiError && err.status === 429) setError(t('resetRateLimited'));
      else if (err instanceof ApiError && err.code === 'AUTH_RESET_EMAIL_NOT_CONFIGURED')
        setError(t('resetEmailNotConfigured'));
      else setError(t('resetRequestFailed'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <ResetCard>
      <header className="mt-7">
        <h1 className="text-[28px] font-semibold leading-tight tracking-tight text-[#102A43] sm:text-[32px]">
          {sent ? t('resetRequestSuccessTitle') : t('forgotPasswordTitle')}
        </h1>
        <p className="mt-2 text-sm leading-6 text-slate-600">
          {sent ? t('resetRequestSuccess') : t('forgotPasswordDescription')}
        </p>
      </header>
      {error && <p role="alert" className="mt-5 rounded-md bg-red-50 p-3 text-sm leading-5 text-red-800">{error}</p>}
      {message && <p role="status" className="mt-5 rounded-md bg-emerald-50 p-3 text-sm leading-5 text-emerald-800">{message}</p>}
      {sent ? (
        <div className="mt-6 rounded-md border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900" role="status">
          <Check size={18} className="mb-2" />
          {t('resetPrivacyMessage')}
        </div>
      ) : (
        <form onSubmit={submit} className="mt-6 space-y-4">
          <label className="block text-xs font-semibold uppercase tracking-[0.08em] text-slate-500">
            {t('emailLabel')}
            <input required type="email" maxLength={254} autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} className={input} />
          </label>
          <button disabled={busy} className="meraki-button mt-1 w-full disabled:cursor-wait disabled:opacity-60">
            {busy ? t('wait') : t('sendResetLink')} <ArrowRight size={16} />
          </button>
        </form>
      )}
      <Link href="/login" className="mt-6 flex min-h-12 items-center justify-center gap-2 rounded-md border border-[#102A43]/20 bg-[#F7F8FA] px-3 text-center text-sm font-semibold text-[#102A43] transition hover:border-[#102A43]/40 hover:bg-slate-50">
        {t('resetBackToSignIn')}
      </Link>
    </ResetCard>
  );
}

export function ResetPasswordPage() {
  const t = useTranslations('auth');
  const [token, setToken] = useState('');
  const tokenInitializationStarted = useRef(false);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [complete, setComplete] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (tokenInitializationStarted.current) return;
    tokenInitializationStarted.current = true;

    const url = new URL(window.location.href);
    const resetToken = url.searchParams.get('token') || '';
    if (resetToken) setToken(resetToken);
    if (url.searchParams.has('token')) {
      url.searchParams.delete('token');
      window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`);
    }
  }, []);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    if (password.length < 10) {
      setError(t('resetPasswordTooShort'));
      return;
    }
    if (password !== confirmPassword) {
      setError(t('passwordsMismatch'));
      return;
    }
    setBusy(true);
    try {
      await completeCustomerPasswordReset({ token, password, confirmPassword });
      setComplete(true);
      setPassword('');
      setConfirmPassword('');
    } catch (err) {
      if (err instanceof ApiError && err.code === 'AUTH_RESET_TOKEN_INVALID') setError(t('resetTokenInvalid'));
      else if (err instanceof ApiError && err.code === 'AUTH_RESET_PASSWORD_MISMATCH') setError(t('passwordsMismatch'));
      else if (err instanceof ApiError && err.status === 429) setError(t('resetRateLimited'));
      else setError(t('resetCompleteFailed'));
    } finally {
      setBusy(false);
    }
  };

  const field = (value: string, update: (value: string) => void, visible: boolean, toggle: () => void, label: string) => (
    <label className="block text-xs font-semibold uppercase tracking-[0.08em] text-slate-500">
      {label}
      <span className="relative mt-1 block">
        <input required type={visible ? 'text' : 'password'} minLength={10} maxLength={200} autoComplete="new-password" value={value} onChange={(event) => update(event.target.value)} className={`${input} pr-12`} />
        <button type="button" onClick={toggle} aria-label={visible ? t('hidePassword') : t('showPassword')} className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-2 text-slate-500 hover:text-[#102A43]">
          {visible ? <EyeOff size={17} /> : <Eye size={17} />}
        </button>
      </span>
    </label>
  );

  return (
    <ResetCard>
      <header className="mt-7">
        <h1 className="text-[28px] font-semibold leading-tight tracking-tight text-[#102A43] sm:text-[32px]">
          {complete ? t('resetCompleteTitle') : t('resetPasswordTitle')}
        </h1>
        <p className="mt-2 text-sm leading-6 text-slate-600">
          {complete ? t('resetCompleteSuccess') : t('resetPasswordDescription')}
        </p>
      </header>
      {error && <p role="alert" className="mt-5 rounded-md bg-red-50 p-3 text-sm leading-5 text-red-800">{error}</p>}
      {complete ? (
        <Link href="/login" className="meraki-button mt-6 w-full">{t('resetBackToSignIn')} <ArrowRight size={16} /></Link>
      ) : token ? (
        <form onSubmit={submit} className="mt-6 space-y-4">
          {field(password, setPassword, showPassword, () => setShowPassword((value) => !value), t('resetNewPassword'))}
          {field(confirmPassword, setConfirmPassword, showConfirmPassword, () => setShowConfirmPassword((value) => !value), t('confirmPasswordLabel'))}
          <p className="text-xs text-slate-500">{t('passwordHint')}</p>
          <button disabled={busy} className="meraki-button mt-1 w-full disabled:cursor-wait disabled:opacity-60">
            {busy ? t('wait') : t('resetSavePassword')} <ArrowRight size={16} />
          </button>
        </form>
      ) : (
        <p role="status" className="mt-5 rounded-md bg-amber-50 p-3 text-sm leading-5 text-amber-900">{t('resetTokenMissing')}</p>
      )}
    </ResetCard>
  );
}
