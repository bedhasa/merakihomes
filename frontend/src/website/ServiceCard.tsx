import React from 'react';
import { Clock3 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { CatalogueService } from '@shared/types';
import { useFormatters } from '../i18n/useFormatters';
import { CategoryImage } from './CategoryImage';

interface ServiceCardProps {
  service: CatalogueService;
  index: number;
  onSelect?: (serviceId: string) => void;
}

/** Large service card shared by the services page and the category page. */
export const ServiceCard: React.FC<ServiceCardProps> = ({ service: s, index, onSelect }) => {
  const tServices = useTranslations('servicesPage');
  const { formatFromPrice } = useFormatters();
  return (
    <button
      type="button"
      onClick={() => onSelect?.(s.id)}
      className="group grid w-full overflow-hidden rounded-md border border-slate-200 bg-white text-left transition hover:-translate-y-0.5 hover:border-[#D4A853] hover:shadow-[0_8px_24px_rgba(212,168,83,0.2)] focus:outline-none focus:ring-2 focus:ring-[#D4A853] lg:grid-cols-2"
    >
      <CategoryImage
        src={s.image}
        alt={tServices('serviceAlt', { name: s.name })}
        className={`h-56 w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04] motion-reduce:transition-none sm:h-72 lg:h-full lg:min-h-[22rem] ${index % 2 === 0 ? 'lg:order-2' : ''}`}
      />
      <div className={`flex flex-col justify-center p-6 sm:p-8 lg:p-10 ${index % 2 === 0 ? 'lg:order-1' : ''}`}>
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-xl font-semibold text-[#102A43] sm:text-2xl">{s.name}</h3>
            <span className="mt-2 inline-block text-xs font-semibold text-[#102A43] underline underline-offset-4">
              {tServices('viewDetails')}
            </span>
          </div>
          <span className="shrink-0 pt-1 text-xs text-slate-500">
            <Clock3 size={13} className="mr-1 inline" />
            {tServices('minutes', { count: s.durationMinutes })}
          </span>
        </div>
        <p className="mt-4 text-sm leading-6 text-slate-600">{s.description}</p>
        <p className="mt-5 text-sm font-semibold">
          {s.fromPrice
            ? tServices('fromPrice', { amount: formatFromPrice(s.fromPrice) ?? '' })
            : tServices('priceAfterReview')}
        </p>
      </div>
    </button>
  );
};
