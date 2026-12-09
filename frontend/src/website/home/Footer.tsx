import React from 'react';
import { Mail, Send, Phone, MapPin, ArrowUpRight, ShieldCheck, Heart } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { CatalogueCategory } from '@shared/types';
import { Link } from '../../i18n/navigation';
import { BrandMark } from './BrandMark';

interface FooterProps {
  onPageChange: (pageId: string) => void;
  onBookNow: () => void;
  categories?: CatalogueCategory[];
  onCategorySelect?: (categoryId: string) => void;
}

const staffPortalUrl =
  process.env.NEXT_PUBLIC_MANAGEMENT_URL ||
  (process.env.NODE_ENV === 'development' ? 'http://localhost:3004/login' : '');

const companyLinks = [
  { id: 'about', labelKey: 'about' as const },
  { id: 'trust', labelKey: 'trust' as const },
  { id: 'faq', footerKey: 'faq' as const },
  { id: 'contact', labelKey: 'contact' as const },
];

export const Footer: React.FC<FooterProps> = ({ onPageChange, onBookNow, categories = [], onCategorySelect }) => {
  const t = useTranslations('footer');
  const tNav = useTranslations('nav');
  return (
    <footer className="border-t border-white/10 bg-[#102A43] pt-12 pb-8 text-white sm:pt-16 sm:pb-12">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-2 gap-x-5 gap-y-9 sm:gap-12 lg:grid-cols-5">
          {/* Brand Info & Mission (Col 1 & 2) */}
          <div className="col-span-2 space-y-4 lg:col-span-2">
            <button
              onClick={() => onPageChange('home')}
              className="inline-flex rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4A853]"
              aria-label={t('ariaLogo')}
            >
              <BrandMark onNavy />
            </button>

            <p className="text-sm leading-relaxed text-white/75 max-w-sm">{t('mission')}</p>

            <div className="pt-2 flex items-center gap-3">
              <a
                href="https://t.me/Bdhs_N"
                target="_blank"
                rel="noreferrer"
                aria-label="Telegram"
                className="grid h-10 w-10 place-items-center rounded-xl bg-white/10 text-white hover:bg-[#D4A853] hover:text-[#102A43] transition-colors"
              >
                <Send size={18} />
              </a>

              <a
                href="mailto:bdhsane@gmail.com"
                aria-label={t('emailUs')}
                className="grid h-10 w-10 place-items-center rounded-xl bg-white/10 text-white hover:bg-[#D4A853] hover:text-[#102A43] transition-colors"
              >
                <Mail size={18} />
              </a>

              <a
                href="tel:+251936259142"
                aria-label={t('callUs')}
                className="grid h-10 w-10 place-items-center rounded-xl bg-white/10 text-white hover:bg-[#D4A853] hover:text-[#102A43] transition-colors"
              >
                <Phone size={18} />
              </a>
            </div>

            <div className="flex items-center gap-2 text-xs text-white/60 pt-2">
              <MapPin size={14} className="text-[#D4A853]" />
              <span>{t('headquarters')}</span>
            </div>
          </div>

          {/* Services Column (Col 3) — links to the active catalogue categories */}
          <div>
            <h3 className="text-xs font-bold tracking-[.18em] uppercase text-[#D4A853] mb-4">
              {t('services')}
            </h3>
            <ul className="space-y-2.5 text-sm text-white/75">
              {categories.map((category) => (
                <li key={category.id}>
                  <button
                    onClick={() => {
                      if (onCategorySelect) onCategorySelect(category.id);
                      else onPageChange('services');
                    }}
                    className="inline-flex min-h-10 items-center py-1 text-left transition-colors hover:text-[#D4A853]"
                  >
                    {category.name}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          {/* Company Column (Col 4) */}
          <div>
            <h3 className="text-xs font-bold tracking-[.18em] uppercase text-[#D4A853] mb-4">
              {t('company')}
            </h3>
            <ul className="space-y-1 text-sm text-white/75">
              {companyLinks.map((c) => (
                <li key={c.id}>
                  <button
                    onClick={() => onPageChange(c.id)}
                    className="inline-flex min-h-10 items-center py-1 text-left transition-colors hover:text-[#D4A853]"
                  >
                    {'labelKey' in c ? tNav(c.labelKey) : t(c.footerKey)}
                  </button>
                </li>
              ))}
              <li>
                <Link href="/careers" className="inline-flex min-h-10 items-center py-1 text-left transition-colors hover:text-[#D4A853]">
                  Careers
                </Link>
              </li>
              <li className="pt-2">
                <Link
                  href="/track-booking"
                  className="inline-flex min-h-10 items-center py-1 font-medium text-white transition-colors hover:text-[#D4A853]"
                >
                  {t('trackExisting')}
                </Link>
              </li>
            </ul>
          </div>

          {/* Direct Contact & Staff Access (Col 5) */}
          <div className="col-span-2 space-y-4 sm:col-span-2 lg:col-span-1">
            <h3 className="text-xs font-bold tracking-[.18em] uppercase text-[#D4A853] mb-4">
              {t('contactSupport')}
            </h3>

            <div className="space-y-2 text-sm text-white/80">
              <p className="font-semibold text-white">{t('directDispatch')}</p>
              <a href="tel:+251936259142" className="inline-flex min-h-10 items-center py-1 hover:text-[#D4A853] transition-colors">
                +251 936 259 142
              </a>
              <a href="tel:+251913394404" className="inline-flex min-h-10 items-center py-1 hover:text-[#D4A853] transition-colors">
                +251 913 394 404
              </a>
            </div>

            <div className="space-y-1 text-sm text-white/80 pt-2">
              <p className="font-semibold text-white">{t('emailInquiries')}</p>
              <a href="mailto:bdhsane@gmail.com" className="inline-flex min-h-10 items-center py-1 hover:text-[#D4A853] transition-colors">
                bdhsane@gmail.com
              </a>
            </div>

            {staffPortalUrl ? (
              <div className="pt-4 border-t border-white/10">
                <a
                  href={staffPortalUrl}
                  className="inline-flex items-center gap-1.5 text-xs text-white/60 hover:text-white transition-colors"
                >
                  <ShieldCheck size={14} className="text-[#D4A853]" />
                  <span>{t('staffPortal')}</span>
                  <ArrowUpRight size={12} />
                </a>
              </div>
            ) : null}
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="mt-10 flex flex-col items-center justify-between gap-4 border-t border-white/10 pt-6 text-center text-xs text-white/70 sm:mt-14 sm:flex-row sm:pt-8 sm:text-left">
          <p>{t('copyright', { year: new Date().getFullYear() })}</p>

          <p className="text-center md:text-right text-white/50 max-w-md">{t('disclaimer')}</p>

          <div className="flex items-center gap-1 text-white/70">
            <span>{t('crafted')}</span>
            <Heart size={13} className="text-[#D4A853] fill-[#D4A853]" />
            <span>{t('forAddis')}</span>
          </div>
        </div>
      </div>
    </footer>
  );
};
