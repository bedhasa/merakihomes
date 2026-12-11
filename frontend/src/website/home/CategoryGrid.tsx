import React, { useMemo } from 'react';
import { ArrowRight, Baby, BrushCleaning, ChefHat, House, ShieldCheck } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { useTranslations } from 'next-intl';
import { CatalogueService } from '@shared/types';
import { groupByCategory } from '@shared/utils/catalogue';
import { CategoryImage } from '../CategoryImage';

interface CategoryGridProps {
  services: CatalogueService[];
  servicesState: 'loading' | 'ready' | 'error';
  onCategory: (categoryId: string) => void;
  onExploreServices: () => void;
}

const categoryIcon = (name: string) => {
  const value = name.toLowerCase();
  if (/clean|maid/.test(value)) return BrushCleaning;
  if (/cook|kitchen/.test(value)) return ChefHat;
  if (/secur/.test(value)) return ShieldCheck;
  if (/nann|care|child/.test(value)) return Baby;
  return House;
};

export const CategoryGrid: React.FC<CategoryGridProps> = ({ services, servicesState, onCategory, onExploreServices }) => {
  const t = useTranslations('categories');
  const tFeatured = useTranslations('featured');
  const tHome = useTranslations('home');
  const reduceMotion = useReducedMotion();
  const groups = useMemo(() => groupByCategory(services), [services]);
  const title = t('title');
  const highlightedHome = title.toLowerCase().lastIndexOf('home');

  return (
    <section
      id="categories"
      aria-labelledby="categories-title"
      className="bg-[#F7F7F5] py-14 transition-colors duration-500 dark:bg-[#0b1724] sm:py-16 lg:py-20"
    >
      <div className="mx-auto max-w-7xl px-5 lg:px-8">
        <motion.header
          initial={reduceMotion ? false : { opacity: 0, y: 14 }}
          whileInView={reduceMotion ? undefined : { opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-40px' }}
          transition={{ duration: 0.4 }}
          className="mx-auto mb-9 max-w-3xl text-center sm:mb-11"
        >
          <p className="inline-flex items-center gap-3 text-xs font-bold uppercase tracking-[.2em] text-[#102A43] dark:text-[#e9c477]">
            <span aria-hidden="true" className="h-[3px] w-9 rounded-full bg-[#D4A853]" />
            {t('eyebrow')}
            <span aria-hidden="true" className="h-[3px] w-9 rounded-full bg-[#D4A853]" />
          </p>
          <h2 id="categories-title" className="mt-4 text-3xl font-bold leading-tight tracking-tight text-[#102A43] dark:text-white sm:text-4xl lg:text-5xl">
            {highlightedHome >= 0 ? (
              <>{title.slice(0, highlightedHome)}<span className="text-[#D4A853]">{title.slice(highlightedHome, highlightedHome + 4)}</span>{title.slice(highlightedHome + 4)}</>
            ) : title}
          </h2>
          <p className="mx-auto mt-3 max-w-2xl text-sm leading-6 text-slate-600 dark:text-slate-300 sm:text-base">
            {t('subtitle')}
          </p>
          <button
            type="button"
            onClick={onExploreServices}
            className="mt-4 inline-flex min-h-10 items-center gap-1.5 rounded-full px-3 text-sm font-semibold text-[#102A43] transition hover:text-[#a87518] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4A853] dark:text-[#e9c477]"
          >
            {tHome('heroCtaExplore')}
            <ArrowRight size={16} aria-hidden="true" className="text-[#D4A853] rtl:rotate-180" />
          </button>
        </motion.header>

        {servicesState === 'loading' && (
          <div role="status" aria-label={tFeatured('loadingLabel')} className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {[...Array(6)].map((_, index) => (
              <div key={index} className="animate-pulse overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-[#14283b]">
                <div className="aspect-[16/9] bg-slate-200 dark:bg-slate-700" />
                <div className="space-y-4 p-5 pt-8">
                  <div className="mx-auto h-6 w-2/3 rounded bg-slate-200 dark:bg-slate-700" />
                  <div className="h-12 rounded bg-slate-100 dark:bg-slate-800" />
                  <div className="h-4 w-1/2 rounded bg-slate-200 dark:bg-slate-700" />
                </div>
              </div>
            ))}
          </div>
        )}

        {servicesState === 'error' && (
          <div role="alert" className="mx-auto my-8 max-w-xl rounded-2xl border border-red-200 bg-red-50 p-8 text-center dark:bg-red-950/30">
            <p className="text-sm font-medium text-red-800 dark:text-red-300">{tFeatured('loadError')}</p>
          </div>
        )}

        {servicesState === 'ready' && groups.length === 0 && (
          <p role="status" className="mx-auto my-8 max-w-xl rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600 dark:border-slate-700 dark:bg-[#14283b] dark:text-slate-300">
            {t('empty')}
          </p>
        )}

        {servicesState === 'ready' && groups.length > 0 && (
          <div className="grid items-stretch gap-5 sm:grid-cols-2 lg:grid-cols-3 lg:gap-6">
            {groups.map(({ category, services: categoryServices }, index) => {
              const Icon = categoryIcon(category.name);
              return (
                <motion.article
                  key={category.id}
                  initial={reduceMotion ? false : { opacity: 0, y: 18 }}
                  whileInView={reduceMotion ? undefined : { opacity: 1, y: 0 }}
                  viewport={{ once: true, margin: '-50px' }}
                  transition={{ duration: 0.4, delay: reduceMotion ? 0 : (index % 3) * 0.06 }}
                  className="group relative flex h-full flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-[0_8px_24px_rgba(16,42,67,.055)] transition duration-300 hover:-translate-y-1 hover:border-[#D4A853]/70 hover:shadow-[0_16px_34px_rgba(16,42,67,.11)] focus-within:ring-2 focus-within:ring-[#D4A853] dark:border-slate-700/80 dark:bg-[#14283b]"
                >
                  <div className="relative aspect-[16/9] shrink-0 overflow-hidden bg-slate-100 dark:bg-slate-800">
                    <CategoryImage
                      src={category.image}
                      alt={t('imageAlt', { name: category.name })}
                      className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04] motion-reduce:transform-none motion-reduce:transition-none"
                      loading="lazy"
                    />
                  </div>
                  <div className="relative -mt-5 flex flex-1 flex-col items-center rounded-t-2xl bg-white px-5 pb-5 pt-9 text-center dark:bg-[#14283b]">
                    <span aria-hidden="true" className="absolute -top-6 flex h-12 w-12 items-center justify-center rounded-full border border-[#e8edf2] bg-white text-[#102A43] shadow-sm dark:border-slate-600 dark:bg-[#1b344b] dark:text-[#e9c477]">
                      <Icon size={22} strokeWidth={1.8} />
                    </span>
                    <h3 className="text-lg font-bold tracking-tight text-[#102A43] dark:text-white sm:text-xl">{category.name}</h3>
                    <p className="mt-2 line-clamp-2 min-h-12 text-sm leading-6 text-slate-600 dark:text-slate-300">
                      {category.description}
                    </p>
                    <span className="mt-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
                      {t('serviceCount', { count: categoryServices.length })}
                    </span>
                    <div className="mt-4 w-full border-t border-slate-100 pt-3 dark:border-slate-700">
                      <button
                        type="button"
                        onClick={() => onCategory(category.id)}
                        className="inline-flex min-h-9 items-center gap-1.5 rounded-md text-sm font-bold text-[#17608d] transition-colors hover:text-[#a87518] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4A853] dark:text-[#9acbea] dark:hover:text-[#e9c477]"
                      >
                        {t('viewServices')}
                        <ArrowRight size={16} aria-hidden="true" className="text-[#D4A853] transition-transform group-hover:translate-x-1 rtl:rotate-180" />
                      </button>
                    </div>
                  </div>
                </motion.article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
};
