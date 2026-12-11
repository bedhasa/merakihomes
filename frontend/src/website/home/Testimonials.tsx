import React, { useEffect, useRef, useState } from 'react';
import { Star, Quote } from 'lucide-react';
import { motion, useReducedMotion, useScroll, useTransform } from 'motion/react';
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
  const sectionRef = useRef<HTMLElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const [travel, setTravel] = useState(0);
  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start start', 'end end'],
  });
  const x = useTransform(scrollYProgress, [0, 1], [0, -travel]);

  useEffect(() => {
    const viewport = viewportRef.current;
    const track = trackRef.current;
    if (!viewport || !track) return;

    const updateTravel = () => setTravel(Math.max(0, track.scrollWidth - viewport.clientWidth));
    updateTravel();
    const observer = new ResizeObserver(updateTravel);
    observer.observe(viewport);
    observer.observe(track);
    return () => observer.disconnect();
  }, []);

  return (
    <section
      ref={sectionRef}
      style={!reduceMotion ? { height: `${testimonialMeta.length * 100}svh` } : undefined}
      className="border-b border-slate-200/80 bg-white transition-colors duration-500 dark:border-slate-800 dark:bg-[#0d1e2e]"
    >
      <div className={!reduceMotion ? 'sticky top-0 flex min-h-[100svh] flex-col justify-center overflow-hidden py-10 sm:py-12 lg:py-14' : 'py-14 sm:py-16 lg:py-28'}>
        <div className="mx-auto mb-8 w-full max-w-7xl px-5 text-center sm:mb-10 lg:mb-12 lg:px-8">
          <div className="mx-auto mb-8 max-w-3xl sm:mb-10">
            <div className="inline-flex items-center gap-2 rounded-full bg-[#102A43]/5 px-3.5 py-1 text-xs font-bold uppercase tracking-[.2em] text-[#102A43] dark:bg-white/10 dark:text-white">
              <span>{t('eyebrow')}</span>
            </div>
            <h2 className="mt-3 text-3xl font-extrabold tracking-tight text-[#102A43] dark:text-white sm:text-4xl lg:text-5xl">
              {t('title')}
            </h2>
            <p className="mt-4 text-base leading-relaxed text-slate-600 dark:text-slate-300 sm:text-lg">
              {t('subtitle')}
            </p>
          </div>
        </div>

        <div
          ref={viewportRef}
          role="region"
          aria-label={t('title')}
          className={`mx-auto w-full max-w-7xl px-5 lg:px-8 ${reduceMotion ? 'overflow-visible' : 'overflow-hidden'}`}
        >
          <motion.div
            ref={trackRef}
            style={!reduceMotion ? { x } : undefined}
            className={`flex gap-4 pb-2 sm:gap-6 ${reduceMotion ? 'w-full flex-col' : 'w-max snap-x snap-mandatory'}`}
          >
            {testimonialMeta.map((item) => {
              const name = t(`${item.prefix}Name`);
              const location = t(`${item.prefix}Location`);
              const service = t(`${item.prefix}Service`);
              const quote = t(`${item.prefix}Quote`);
              return (
                <article
                  key={item.prefix}
                  className={`flex min-h-[340px] shrink-0 flex-col rounded-3xl border border-slate-200/90 bg-[#FBF9F4] p-5 shadow-sm transition-all duration-500 hover:shadow-lg dark:border-slate-700/80 dark:bg-[#14283b] sm:min-h-[360px] sm:p-8 lg:p-10 ${reduceMotion ? 'w-full' : 'w-[min(82vw,760px)] snap-center'}`}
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
                </article>
              );
            })}
          </motion.div>
        </div>
      </div>
    </section>
  );
};
