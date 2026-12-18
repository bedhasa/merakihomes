import React from 'react';
import { ArrowRight } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { CatalogueService } from '@shared/types';
import { useFormatters } from '../i18n/useFormatters';
import { CategoryImage } from './CategoryImage';

interface ServiceCardProps {
  service: CatalogueService;
  onSelect?: (serviceId: string) => void;
  onBook?: (serviceId: string) => void;
}

/** Consistent catalogue card shared by the services page and category detail page. */
export const ServiceCard: React.FC<ServiceCardProps> = ({ service: s, onSelect, onBook }) => {
  const tServices = useTranslations('servicesPage');
  const tCommon = useTranslations('common');
  const { formatFromPrice } = useFormatters();
  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-[1.4rem] border border-[#e9e4da] bg-white text-left shadow-[0_8px_26px_rgba(16,42,67,.05)] transition duration-300 hover:-translate-y-1 hover:border-[#D4A853]/70 hover:shadow-[0_18px_40px_rgba(16,42,67,.12)] dark:border-slate-700/80 dark:bg-[#14283b] dark:hover:border-[#D4A853]/60">
      <div className="relative aspect-[16/9] w-full overflow-hidden bg-slate-100 dark:bg-slate-800">
        <CategoryImage
          src={s.image}
          alt={tServices('serviceAlt', { name: s.name })}
          className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04] motion-reduce:transition-none"
          loading="lazy"
        />
      </div>
      <div className="flex flex-1 flex-col p-5 sm:p-6">
        <h3 className="meraki-heading text-lg tracking-tight text-[#102A43] dark:text-white sm:text-xl">{s.name}</h3>
        <p className="meraki-copy mt-2 line-clamp-3 min-h-[4.5rem] text-sm leading-6 text-slate-600 dark:text-slate-300">{s.description}</p>
        {s.suitableFor ? <p className="mt-3 line-clamp-2 text-xs leading-5 text-slate-500 dark:text-slate-400">{s.suitableFor}</p> : null}
        <div className="mt-auto flex items-end justify-between gap-3 border-t border-slate-100 pt-4 dark:border-slate-700">
          <span className="text-sm font-bold text-[#102A43] dark:text-[#e9c477]">
            {s.fromPrice
              ? tServices('fromPrice', { amount: formatFromPrice(s.fromPrice) ?? '' })
              : tServices('priceAfterReview')}
          </span>
          <button type="button" onClick={() => onSelect?.(s.id)} className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-lg px-2 text-sm font-bold text-[#102A43] hover:text-[#a87518] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4A853] dark:text-white dark:hover:text-[#e9c477]">
            {tServices('viewDetails')}
            <ArrowRight size={16} aria-hidden="true" className="text-[#D4A853] rtl:rotate-180" />
          </button>
        </div>
        <button type="button" onClick={() => onBook?.(s.id)} className="mt-3 inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-[#102A43] px-4 text-sm font-bold text-white transition hover:bg-[#173a59] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4A853] dark:bg-[#D4A853] dark:text-[#102A43]">{tCommon('bookNow')}</button>
      </div>
    </article>
  );
};
