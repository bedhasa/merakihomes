import React, { useMemo } from 'react';
import { ArrowRight } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { useTranslations } from 'next-intl';
import { CatalogueService } from '@shared/types';
import { groupByCategory } from '@shared/utils/catalogue';
import { CategoryImage } from '../CategoryImage';

interface CategoryGridProps {
  services: CatalogueService[];
  servicesState: 'loading' | 'ready' | 'error';
  onCategory: (categoryId: string) => void;
}

export const CategoryGrid: React.FC<CategoryGridProps> = ({ services, servicesState, onCategory }) => {
  const t = useTranslations('categories');
  const tFeatured = useTranslations('featured');
  const reduceMotion = useReducedMotion();
  const groups = useMemo(() => groupByCategory(services), [services]);

  return (
    <section
      id="categories"
      aria-labelledby="categories-title"
      className="bg-[#F8FAFC] py-20 transition-colors duration-300 dark:bg-[#0b1724] lg:py-28"
    >
      <div className="mx-auto max-w-7xl px-5 lg:px-8">
        <motion.div
          initial={reduceMotion ? false : { opacity: 0, y: 16 }}
          whileInView={reduceMotion ? undefined : { opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-40px' }}
          transition={{ duration: 0.4 }}
          className="mb-10 flex flex-col justify-between gap-6 md:mb-12 md:flex-row md:items-end"
        >
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full bg-[#102A43]/5 px-3.5 py-1 text-xs font-bold uppercase tracking-[.2em] text-[#102A43] dark:bg-white/10 dark:text-white">
              <span>{t('eyebrow')}</span>
            </div>
            <h2
              id="categories-title"
              className="mt-4 text-3xl font-bold tracking-tight text-[#102A43] dark:text-white sm:text-4xl lg:text-5xl"
            >
              {t('title')}
            </h2>
            <p className="mt-4 text-base leading-7 text-slate-600 dark:text-slate-300 sm:text-lg">
              {t('subtitle')}
            </p>
          </div>
        </motion.div>

        {servicesState === 'loading' && (
          <div
            role="status"
            aria-label={tFeatured('loadingLabel')}
            className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4"
          >
            {[...Array(4)].map((_, index) => (
              <div
                key={index}
                className="animate-pulse overflow-hidden rounded-3xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-[#14283b]"
              >
                <div className="h-48 bg-slate-200 dark:bg-slate-700" />
                <div className="space-y-4 p-5">
                  <div className="h-7 w-3/4 rounded bg-slate-200 dark:bg-slate-700" />
                  <div className="h-16 rounded bg-slate-100 dark:bg-slate-800" />
                  <div className="h-5 w-24 rounded bg-slate-200 dark:bg-slate-700" />
                </div>
              </div>
            ))}
          </div>
        )}

        {servicesState === 'error' && (
          <div
            role="alert"
            className="mx-auto my-8 max-w-xl rounded-2xl border border-red-200 bg-red-50 p-8 text-center dark:bg-red-950/30"
          >
            <p className="text-sm font-medium text-red-800 dark:text-red-300">{tFeatured('loadError')}</p>
          </div>
        )}

        {servicesState === 'ready' && groups.length === 0 && (
          <p
            role="status"
            className="mx-auto my-8 max-w-xl rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600 dark:border-slate-700 dark:bg-[#14283b] dark:text-slate-300"
          >
            {t('empty')}
          </p>
        )}

        {servicesState === 'ready' && groups.length > 0 && (
          <div className="grid items-stretch gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {groups.map(({ category, services: categoryServices }, index) => (
              <motion.article
                key={category.id}
                initial={reduceMotion ? false : { opacity: 0, y: 20 }}
                whileInView={reduceMotion ? undefined : { opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-60px' }}
                transition={{ duration: 0.42, delay: reduceMotion ? 0 : Math.min(index % 4, 3) * 0.06 }}
                whileHover={reduceMotion ? undefined : { y: -3 }}
                className="group relative flex h-full flex-col overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-sm transition-all duration-300 focus-within:ring-2 focus-within:ring-[#D4A853] hover:border-[#D4A853]/70 hover:shadow-xl hover:shadow-[#102A43]/[0.08] dark:border-slate-700/80 dark:bg-[#14283b]"
              >
                <div className="relative h-48 shrink-0 overflow-hidden bg-slate-100 dark:bg-slate-800 sm:h-52">
                  <CategoryImage
                    src={category.image}
                    alt={t('imageAlt', { name: category.name })}
                    className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.045] motion-reduce:transform-none motion-reduce:transition-none"
                    loading="lazy"
                  />
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-gradient-to-t from-[#102A43]/45 via-transparent to-transparent opacity-70 transition-opacity duration-300 group-hover:opacity-50"
                  />
                </div>

                <div className="flex flex-1 flex-col p-5 sm:p-6">
                  <h3 className="text-xl font-bold tracking-tight text-[#102A43] dark:text-white">
                    <button
                      type="button"
                      onClick={() => onCategory(category.id)}
                      className="text-left focus-visible:outline-none after:absolute after:inset-0 after:content-['']"
                    >
                      {category.name}
                    </button>
                  </h3>
                  <p className="mt-3 line-clamp-3 flex-1 text-sm leading-6 text-slate-600 dark:text-slate-300">
                    {category.description}
                  </p>
                  <div className="mt-6 flex items-center justify-between gap-3 border-t border-slate-200 pt-5 dark:border-slate-700">
                    <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                      {t('serviceCount', { count: categoryServices.length })}
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-sm font-bold text-[#102A43] dark:text-[#D4A853]">
                      {t('viewServices')}
                      <ArrowRight
                        size={15}
                        aria-hidden="true"
                        className="transition-transform group-hover:translate-x-1 rtl:rotate-180"
                      />
                    </span>
                  </div>
                </div>
              </motion.article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
};
