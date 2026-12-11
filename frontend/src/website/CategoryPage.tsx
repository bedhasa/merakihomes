import React, { useMemo } from 'react';
import { ArrowRight } from 'lucide-react';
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
      <section className="mx-auto max-w-7xl px-5 py-8 lg:px-8">
        <div className="mb-6">{backButton}</div>
        <div className="grid gap-8 lg:grid-cols-[1.05fr_.95fr] lg:items-center">
          <CategoryImage
            src={category.image}
            alt={tCategories('imageAlt', { name: category.name })}
            className="h-64 w-full rounded-md object-cover sm:h-[400px]"
          />
          <div>
            <p className="text-xs font-semibold uppercase tracking-[.18em] text-[#8C6A2F]">
              {tCategories('serviceCount', { count: categoryServices.length })}
            </p>
            <h1 className="mt-3 text-3xl font-semibold leading-tight text-[#102A43] sm:text-4xl">
              {category.name}
            </h1>
            <p className="mt-4 text-base leading-7 text-slate-600">{category.description}</p>
            <PrimaryButton onClick={() => onBook(category.id)} className="mt-6">
              {tCommon('bookNow')}
            </PrimaryButton>
          </div>
        </div>
      </section>
      <section className="mx-auto max-w-7xl px-5 pb-12 lg:px-8 lg:pb-16">
        <div className="grid items-stretch gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {categoryServices.map((service) => (
            <ServiceCard key={service.id} service={service} onSelect={onServiceDetails} />
          ))}
        </div>
      </section>
    </>
  );
};
