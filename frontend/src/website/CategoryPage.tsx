import React, { useMemo } from 'react';
import { ArrowRight, Check } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { CatalogueService } from '@shared/types';
import { groupByCategory } from '@shared/utils/catalogue';
import { ServiceCard } from './ServiceCard';
import { CategoryImage } from './CategoryImage';
import { PrimaryButton } from '../components/PrimaryButton';

interface CategoryPageProps {
  services: CatalogueService[];
  servicesState: 'loading' | 'ready' | 'error';
  categoryId?: string;
  onServiceDetails?: (serviceId: string) => void;
  onBackToAll: () => void;
  onBook: (categoryId: string) => void;
}

export const CategoryPage: React.FC<CategoryPageProps> = ({
  services,
  servicesState,
  categoryId,
  onServiceDetails,
  onBackToAll,
  onBook,
}) => {
  const t = useTranslations('categoryPage');
  const tCommon = useTranslations('common');
  const tCategories = useTranslations('categories');
  const tServices = useTranslations('servicesPage');
  const group = useMemo(
    () => groupByCategory(services).find((g) => g.category.id === categoryId),
    [services, categoryId],
  );

  const backButton = (
    <button
      type="button"
      onClick={onBackToAll}
      className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-[#102A43] underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4A853]"
    >
      <ArrowRight size={16} className="rotate-180" aria-hidden="true" />
      {t('backToAll')}
    </button>
  );

  if (servicesState === 'loading') {
    return (
      <section className="mx-auto max-w-7xl px-5 py-12 lg:px-8">
        <p role="status" className="text-sm">
          {tServices('loading')}
        </p>
      </section>
    );
  }

  if (servicesState === 'error') {
    return (
      <section className="mx-auto max-w-7xl px-5 py-12 lg:px-8">
        <p role="alert" className="text-sm text-red-700">
          {tServices('loadError')}
        </p>
      </section>
    );
  }

  if (!group) {
    return (
      <section className="mx-auto max-w-3xl px-5 py-16">
        <h1 className="text-2xl font-semibold text-[#102A43]">{t('notFoundTitle')}</h1>
        <p className="mt-3 text-sm text-slate-600">{t('notFoundBody')}</p>
        <button type="button" onClick={onBackToAll} className="meraki-button mt-6">
          {t('backToAll')}
        </button>
      </section>
    );
  }

  const { category, services: categoryServices } = group;
  return (
    <>
      <section className="mx-auto max-w-7xl px-5 py-6 lg:px-8">
        <div className="mb-6">{backButton}</div>
        <div className="relative isolate overflow-hidden rounded-[1.75rem] bg-[#102A43] shadow-[0_20px_55px_rgba(16,42,67,.18)]">
          <CategoryImage
            src={category.image}
            alt={tCategories('imageAlt', { name: category.name })}
            className="absolute inset-0 -z-20 h-full w-full object-cover"
          />
          <div className="absolute inset-0 -z-10 bg-gradient-to-r from-[#071b2d]/95 via-[#102A43]/80 to-[#102A43]/20" />
          <div className="grid min-h-[360px] items-end gap-8 p-6 text-white sm:min-h-[400px] sm:p-10 lg:min-h-[460px] lg:grid-cols-[minmax(0,1.2fr)_minmax(250px,.8fr)] lg:items-center lg:p-14">
            <div className="max-w-2xl">
              <p className="text-xs font-bold uppercase tracking-[.18em] text-[#f0d594]">
                {tCategories('serviceCount', { count: categoryServices.length })}
              </p>
              <h1 className="meraki-heading mt-3 text-3xl leading-tight sm:text-5xl">{category.name}</h1>
              <p className="meraki-copy mt-4 max-w-xl text-base leading-7 text-white/90 sm:text-lg">{category.description}</p>
              <PrimaryButton onClick={() => onBook(category.id)} className="mt-6">
                {tCommon('bookNow')}
              </PrimaryButton>
            </div>
            {category.benefits?.length ? (
              <div className="rounded-2xl border border-white/20 bg-[#071b2d]/65 p-5 backdrop-blur-sm sm:p-6">
                <h2 className="text-sm font-bold uppercase tracking-[.12em] text-[#f0d594]">{t('benefitsTitle')}</h2>
                <ul className="mt-4 space-y-3">
                  {category.benefits.map((benefit, index) => (
                    <li key={`${index}-${benefit}`} className="flex gap-3 text-sm leading-6 text-white/90">
                      <Check size={18} className="mt-1 shrink-0 text-[#e9bd68]" aria-hidden="true" />
                      <span>{benefit}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>
        </div>
      </section>
      <section className="mx-auto max-w-7xl px-5 pb-12 pt-3 lg:px-8 lg:pb-16">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-[.18em] text-[#8C6A2F]">{tCategories('eyebrow')}</p>
            <h2 className="mt-2 text-2xl font-bold text-[#102A43] sm:text-3xl">{t('availableServices')}</h2>
          </div>
          <p className="text-sm text-slate-500">{tCategories('serviceCount', { count: categoryServices.length })}</p>
        </div>
        <div className="grid items-stretch gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {categoryServices.map((service) => (
            <ServiceCard key={service.id} service={service} onSelect={onServiceDetails} onBook={() => onBook(category.id)} />
          ))}
        </div>
      </section>
    </>
  );
};
