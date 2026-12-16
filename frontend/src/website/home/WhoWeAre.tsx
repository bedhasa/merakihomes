import React, { useEffect, useRef } from 'react';
import { animate, motion, useInView, useMotionValue, useReducedMotion, useTransform } from 'motion/react';
import { ArrowRight, Award, Headphones, HeartHandshake, Home, ShieldCheck, Star } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { formatNumber } from '@shared/utils/formatters';

interface WhoWeAreProps {
  onAboutClick: () => void;
}

const AnimatedMetric: React.FC<{ value: number; suffix: string; decimals?: number }> = ({
  value,
  suffix,
  decimals = 0,
}) => {
  const locale = useLocale();
  const reduceMotion = useReducedMotion();
  const counter = useMotionValue(reduceMotion ? value : 0);
  const display = useTransform(
    counter,
    (latest) => `${decimals ? latest.toFixed(decimals) : formatNumber(Math.round(latest), locale)}${suffix}`,
  );
  const ref = useRef<HTMLSpanElement>(null);
  const isInView = useInView(ref, { once: true, amount: 0.65 });

  useEffect(() => {
    if (!isInView) return;
    if (reduceMotion) {
      counter.set(value);
      return;
    }
    const controls = animate(counter, value, { duration: 1.25, ease: 'easeOut' });
    return () => controls.stop();
  }, [counter, isInView, reduceMotion, value]);

  return <motion.span ref={ref}>{display}</motion.span>;
};

export const WhoWeAre: React.FC<WhoWeAreProps> = ({ onAboutClick }) => {
  const t = useTranslations('whoWeAre');
  const reduceMotion = useReducedMotion();

  const metrics: Array<{ value: number; suffix: string; decimals?: number; text?: string; labelKey: 'metricHomes' | 'metricRating' | 'metricVerified' | 'metricSupport'; icon: typeof Home }> = [
    { value: 600, suffix: '+', labelKey: 'metricHomes', icon: Home },
    { value: 4.9, suffix: ' / 5', decimals: 1, labelKey: 'metricRating', icon: Star },
    { value: 100, suffix: '%', labelKey: 'metricVerified', icon: ShieldCheck },
    // Not a quantity, so it is shown as text instead of counting up.
    { value: 0, text: '24/7', suffix: '', labelKey: 'metricSupport', icon: Headphones },
  ];

  return (
    <section
      aria-labelledby="who-we-are-title"
      className="bg-white py-14 transition-colors duration-500 dark:bg-[#0b1724] sm:py-16 lg:py-28"
    >
      <div className="mx-auto grid max-w-7xl items-center gap-10 px-5 lg:grid-cols-[.95fr_1.05fr] lg:gap-16 lg:px-8">
        <div className="group relative">
          <div
            aria-hidden="true"
            className="absolute -bottom-4 -left-4 h-1/2 w-1/2 rounded-[2rem] bg-[#D4A853]/15"
          />
          <div className="relative overflow-hidden rounded-[1.75rem] shadow-[0_24px_60px_rgba(16,42,67,0.18)]">
            <video
              aria-label={t('imageAlt')}
              autoPlay={!reduceMotion}
              muted
              loop
              playsInline
              controls={reduceMotion}
              preload="metadata"
              className="h-[260px] w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.035] motion-reduce:transition-none sm:h-[420px] lg:h-[500px]"
            >
              <source src="/videos/who-we-are-meraki-services.mp4" type="video/mp4" />
            </video>
          </div>
        </div>

        <div>
          <div className="inline-flex items-center gap-2 rounded-full bg-[#102A43]/5 px-3.5 py-1 text-xs font-bold uppercase tracking-[.2em] text-[#102A43] dark:bg-white/10 dark:text-white">
            <span>{t('eyebrow')}</span>
          </div>
          <h2
            id="who-we-are-title"
            className="mt-4 text-3xl font-bold leading-tight tracking-tight text-[#102A43] dark:text-white sm:text-4xl lg:text-[2.75rem]"
          >
            {t('title')}
          </h2>
          <p className="mt-5 text-base leading-7 text-slate-600 dark:text-slate-300">{t('body')}</p>

          <div className="mt-7 grid gap-5 sm:grid-cols-2">
            <article className="border-l-2 border-[#D4A853] pl-4">
              <h3 className="flex items-center gap-2 text-sm font-bold text-[#102A43] dark:text-white">
                <HeartHandshake size={17} className="text-[#8C6A2F] dark:text-[#D4A853]" aria-hidden="true" />
                {t('missionTitle')}
              </h3>
              <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-300">{t('missionBody')}</p>
            </article>
            <article className="border-l-2 border-[#D4A853] pl-4">
              <h3 className="flex items-center gap-2 text-sm font-bold text-[#102A43] dark:text-white">
                <Award size={17} className="text-[#8C6A2F] dark:text-[#D4A853]" aria-hidden="true" />
                {t('visionTitle')}
              </h3>
              <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-300">{t('visionBody')}</p>
            </article>
          </div>

          <button
            type="button"
            onClick={onAboutClick}
            className="group mt-7 inline-flex min-h-11 items-center gap-2 rounded-lg border border-[#102A43]/30 px-5 text-sm font-semibold text-[#102A43] transition-all hover:-translate-y-0.5 hover:border-[#D4A853] hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4A853] dark:border-white/25 dark:text-white"
          >
            {t('learnMore')}{' '}
            <ArrowRight
              size={16}
              aria-hidden="true"
              className="transition-transform group-hover:translate-x-1"
            />
          </button>

          <div
            role="group"
            aria-label={t('metricsLabel')}
            className="mt-8 grid grid-cols-2 gap-4 border-t border-slate-200 pt-6 dark:border-slate-700 sm:grid-cols-4 lg:gap-3"
          >
            {metrics.map(({ value, suffix, decimals, text, labelKey, icon: Icon }, index) => (
              <motion.div
                key={labelKey}
                initial={reduceMotion ? false : { opacity: 0, y: 14 }}
                whileInView={reduceMotion ? undefined : { opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-30px' }}
                transition={{ duration: 0.35, delay: reduceMotion ? 0 : index * 0.07 }}
                className="min-w-0"
              >
                <Icon size={17} className="text-[#8C6A2F] dark:text-[#D4A853]" aria-hidden="true" />
                <p className="mt-2 text-xl font-extrabold tracking-tight text-[#102A43] dark:text-white sm:text-2xl">
                  {text ?? <AnimatedMetric value={value} suffix={suffix} decimals={decimals} />}
                </p>
                <p className="mt-1 text-[11px] leading-4 text-slate-600 dark:text-slate-300 sm:text-xs">
                  {t(labelKey)}
                </p>
              </motion.div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};
