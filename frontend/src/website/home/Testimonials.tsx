import React from 'react';
import { Star, Quote } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { useTranslations } from 'next-intl';

const testimonialMeta = [
  {
    prefix: 's1',
    rating: 5,
    avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80',
  },
  {
    prefix: 's5',
    rating: 5,
    avatar: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=200&q=80',
  },
] as const;

export const Testimonials: React.FC = () => {
  const t = useTranslations('stories');
  const reduceMotion = useReducedMotion();
  return (
    <section className="border-b border-slate-200/80 bg-white py-20 transition-colors duration-300 dark:border-slate-800 dark:bg-[#0d1e2e] lg:py-28">
      <div className="mx-auto max-w-7xl px-5 lg:px-8">
        <div className="text-center max-w-3xl mx-auto mb-14">
          <div className="inline-flex items-center gap-2 rounded-full bg-[#102A43]/5 dark:bg-white/10 px-3.5 py-1 text-xs font-bold uppercase tracking-[.2em] text-[#102A43] dark:text-white">
            <span>{t('eyebrow')}</span>
          </div>
          <h2 className="mt-3 text-3xl sm:text-4xl lg:text-5xl font-extrabold text-[#102A43] dark:text-white tracking-tight">
            {t('title')}
          </h2>
          <p className="mt-4 text-base sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed">
            {t('subtitle')}
          </p>
        </div>

        <div className="mx-auto grid max-w-5xl gap-5 md:grid-cols-2">
          {testimonialMeta.map((item, index) => {
            const name = t(`${item.prefix}Name`);
            const location = t(`${item.prefix}Location`);
            const service = t(`${item.prefix}Service`);
            const quote = t(`${item.prefix}Quote`);
            return (
              <motion.article
                key={item.prefix}
                initial={reduceMotion ? false : { opacity: 0, y: 16 }}
                whileInView={reduceMotion ? undefined : { opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-35px' }}
                transition={{ duration: reduceMotion ? 0 : 0.35, delay: reduceMotion ? 0 : index * 0.06 }}
                className="flex flex-col rounded-3xl border border-slate-200/90 bg-[#F8FAFC] p-7 dark:border-slate-700/80 dark:bg-[#14283b] sm:p-9"
              >
                <div className="mb-5 flex items-start justify-between gap-3">
                  <Quote size={30} className="shrink-0 text-[#D4A853]/60" aria-hidden="true" />
                  <span
                    className="inline-flex items-center gap-1 rounded-full bg-[#D4A853]/15 px-2.5 py-1 text-xs font-bold text-[#76571F] dark:text-[#F0D594]"
                    aria-label={t('ratingAria', { rating: item.rating })}
                  >
                    <Star size={13} fill="currentColor" aria-hidden="true" /> {item.rating}.0
                  </span>
                </div>
                <blockquote className="flex-1 text-sm leading-7 text-[#102A43] dark:text-white">
                  “{quote}”
                </blockquote>
                <div className="mt-6 flex items-center gap-3 border-t border-slate-200/80 pt-5 dark:border-slate-700/80">
                  <img
                    src={item.avatar}
                    alt=""
                    className="h-12 w-12 rounded-full border-2 border-[#D4A853] object-cover shadow-sm"
                    loading="lazy"
                  />
                  <div className="min-w-0">
                    <h3 className="truncate text-sm font-bold text-[#102A43] dark:text-white">{name}</h3>
                    <p className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">{location}</p>
                  </div>
                </div>
                <p className="mt-4 w-fit rounded-full bg-[#102A43]/5 px-3 py-1 text-[11px] font-semibold text-[#102A43] dark:bg-white/10 dark:text-[#D4A853]">
                  {service}
                </p>
              </motion.article>
            );
          })}
        </div>
      </div>
    </section>
  );
};
