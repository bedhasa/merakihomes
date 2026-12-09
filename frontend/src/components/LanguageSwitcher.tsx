'use client';

import { useLocale, useTranslations } from 'next-intl';
import { usePathname, useRouter } from '../i18n/navigation';
import { uiLocales, type UiLocale } from '../../../shared/locales/config';

type Props = {
  className?: string;
  compact?: boolean;
};

export function LanguageSwitcher({ className = '', compact = false }: Props) {
  const t = useTranslations('common');
  const locale = useLocale() as UiLocale;
  const router = useRouter();
  const pathname = usePathname();

  const labels: Record<UiLocale, string> = {
    en: t('english'),
    am: t('amharic'),
  };

  if (compact) {
    return (
      <label className={`inline-flex items-center ${className}`}>
        <span className="sr-only">{t('language')}</span>
        <select
          aria-label={t('language')}
          value={locale}
          onChange={(event) => router.replace(pathname, { locale: event.target.value as UiLocale })}
          className="min-h-10 w-[4.25rem] rounded-lg border border-slate-200 bg-white px-1.5 text-center text-xs font-semibold text-[#102A43] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4A853] dark:border-slate-600 dark:bg-[#173A58] dark:text-white"
        >
          {uiLocales.map((code) => <option key={code} value={code}>{code === 'en' ? 'EN' : 'አማ'}</option>)}
        </select>
      </label>
    );
  }

  return (
    <div role="group" aria-label={t('language')} className={`inline-flex items-center gap-1 ${className}`}>
      {uiLocales.map((code) => {
        const active = locale === code;
        return (
          <button
            key={code}
            type="button"
            aria-pressed={active}
            onClick={() => {
              if (active) return;
              // Keep the query and hash (the booking flow's ?step=, a service preselection), so switching
              // language never moves the customer to another page or step.
              const { search, hash } = window.location;
              router.replace(`${pathname}${search}${hash}`, { locale: code });
            }}
            className={`min-h-9 rounded-md px-2.5 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4A853] ${
              active
                ? 'bg-[#102A43] text-white dark:bg-[#D4A853] dark:text-[#102A43]'
                : 'text-slate-600 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-white/10'
            }`}
          >
            {compact ? (code === 'am' ? 'አማ' : 'EN') : labels[code]}
          </button>
        );
      })}
    </div>
  );
}
