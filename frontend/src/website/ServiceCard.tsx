import React from 'react';
import { ArrowRight, Clock3 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { CatalogueService } from '@shared/types';
import { useFormatters } from '../i18n/useFormatters';
import { CategoryImage } from './CategoryImage';

interface ServiceCardProps {
  service: CatalogueService;
  onSelect?: (serviceId: string) => void;
}

/** Consistent catalogue card shared by the services page and category detail page. */
export const ServiceCard: React.FC<ServiceCardProps> = ({ service: s, onSelect }) => {
  const tServices = useTranslations('servicesPage');
  const { formatFromPrice } = useFormatters();
  return (
    <button
      type="button"
      onClick={() => onSelect?.(s.id)}
      className="group flex h-full w-full flex-col overflow-hidden rounded-[1.4rem] border border-[#e9e4da] bg-white text-left shadow-[0_8px_26px_rgba(16,42,67,.05)] transition duration-300 hover:-translate-y-1 hover:border-[#D4A853]/70 hover:shadow-[0_18px_40px_rgba(16,42,67,.12)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4A853] dark:border-slate-700/80 dark:bg-[#14283b] dark:hover:border-[#D4A853]/60"
    >
      <div className="relative aspect-[16/9] w-full overflow-hidden bg-slate-100 dark:bg-slate-800">
        <CategoryImage
          src={s.image}
          alt={tServices('serviceAlt', { name: s.name })}
          className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04] motion-reduce:transition-none"
          loading="lazy"
        />
        <span className="absolute right-3 top-3 inline-flex items-center gap-1.5 rounded-full border border-white/70 bg-white/90 px-3 py-1.5 text-xs font-semibold text-[#102A43] shadow-sm backdrop-blur-sm dark:border-slate-600 dark:bg-[#0b1724]/90 dark:text-white">
          <Clock3 size={14} aria-hidden="true" />
          {tServices('minutes', { count: s.durationMinutes })}
        </span>
      </div>
      <div className="flex flex-1 flex-col p-5 sm:p-6">
        <h3 className="text-lg font-bold tracking-tight text-[#102A43] dark:text-white sm:text-xl">{s.name}</h3>
        <p className="mt-2 line-clamp-3 min-h-[4.5rem] text-sm leading-6 text-slate-600 dark:text-slate-300">{s.description}</p>
        <div className="mt-auto flex items-end justify-between gap-3 border-t border-slate-100 pt-4 dark:border-slate-700">
          <span className="text-sm font-bold text-[#102A43] dark:text-[#e9c477]">
            {s.fromPrice
              ? tServices('fromPrice', { amount: formatFromPrice(s.fromPrice) ?? '' })
              : tServices('priceAfterReview')}
          </span>
          <span className="inline-flex shrink-0 items-center gap-1.5 text-sm font-bold text-[#102A43] transition-colors group-hover:text-[#a87518] dark:text-white dark:group-hover:text-[#e9c477]">
            {tServices('viewDetails')}
            <ArrowRight size={16} aria-hidden="true" className="text-[#D4A853] transition-transform group-hover:translate-x-1 rtl:rotate-180" />
          </span>
        </div>
      </div>
    </button>
  );
};
