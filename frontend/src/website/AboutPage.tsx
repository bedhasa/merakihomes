import React from 'react';
import { Compass, HeartHandshake } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { useTranslations } from 'next-intl';

const heroImage = '/meraki-home-services-team.png';
const storyImage =
  'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=1400&q=85';
const missionImage = '/about-mission-team.png';
const visionImage = '/about-vision-ethiopian-family.png';

export const AboutPage: React.FC = () => {
  const t = useTranslations('about');
  const reduceMotion = useReducedMotion();
  const reveal = (delay = 0) => ({
    initial: reduceMotion ? false : { opacity: 0, y: 16 },
    whileInView: reduceMotion ? undefined : { opacity: 1, y: 0 },
    viewport: { once: true, margin: '-50px' },
    transition: {
      duration: reduceMotion ? 0 : 0.45,
      delay: reduceMotion ? 0 : delay,
      ease: 'easeOut' as const,
    },
  });

  return (
    <div className="overflow-hidden bg-[#FBF9F4] text-[#102A43] transition-colors duration-500 dark:bg-[#0b1724] dark:text-white">
      <section
        aria-labelledby="about-hero-title"
        className="relative isolate -mt-20 overflow-hidden px-5 pb-12 pt-32 sm:pb-16 lg:px-8 lg:pb-20"
      >
        <div aria-hidden="true" className="pointer-events-none absolute -right-48 -top-48 -z-10 h-[34rem] w-[34rem] rounded-full border-[3rem] border-[#D4A853]/10 sm:h-[42rem] sm:w-[42rem]" />
        <div className="mx-auto grid max-w-7xl items-center gap-9 lg:grid-cols-[.9fr_1.1fr] lg:gap-16">
          <motion.div {...reveal()} className="max-w-2xl">
            <p className="inline-flex items-center gap-3 text-xs font-bold uppercase tracking-[.22em] text-[#80601f] dark:text-[#e9c477]">
              <span aria-hidden="true" className="h-[3px] w-12 rounded-full bg-[#D4A853]" />
              Meraki Services
            </p>
            <h1
              id="about-hero-title"
              className="mt-5 text-[clamp(2.7rem,5.2vw,4.8rem)] font-bold leading-[1.04] tracking-[-.045em] text-[#102A43] dark:text-white"
            >
              {t('heroTitle')}
            </h1>
            <p className="mt-5 max-w-xl text-base leading-7 text-slate-600 dark:text-slate-300 sm:text-lg sm:leading-8">
              {t('heroSubtitle')}
            </p>
          </motion.div>

          <motion.div {...reveal(0.08)} className="group relative">
            <div aria-hidden="true" className="absolute -inset-3 -rotate-2 rounded-[2rem] bg-[#D4A853]/20 transition-transform duration-500 group-hover:rotate-0" />
            <img
              src={heroImage}
              alt=""
              fetchPriority="high"
              className="relative aspect-[4/3] w-full rounded-[1.7rem] object-cover shadow-xl shadow-[#102A43]/15 sm:aspect-[16/10] lg:aspect-[4/3]"
            />
          </motion.div>
        </div>
      </section>

      <section aria-labelledby="about-story-title" className="px-5 py-14 sm:py-16 lg:px-8 lg:py-20">
        <div className="mx-auto grid max-w-7xl items-center gap-8 lg:grid-cols-[1.02fr_.98fr] lg:gap-14">
          <motion.div {...reveal()} className="group relative overflow-hidden rounded-[1.7rem] border border-[#e9e4da] shadow-[0_18px_45px_rgba(16,42,67,.1)] dark:border-slate-700">
            <img
              src={storyImage}
              alt={t('storyImageAlt')}
              loading="lazy"
              className="aspect-[4/3] w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.035] motion-reduce:transform-none motion-reduce:transition-none"
            />
          </motion.div>
          <motion.div {...reveal(0.06)}>
            <p className="inline-flex items-center gap-3 text-xs font-bold uppercase tracking-[.2em] text-[#80601f] dark:text-[#e9c477]">
              <span aria-hidden="true" className="h-[3px] w-10 rounded-full bg-[#D4A853]" />
              {t('storyEyebrow')}
            </p>
            <h2 id="about-story-title" className="mt-4 text-3xl font-bold leading-tight tracking-tight text-[#102A43] dark:text-white sm:text-4xl">
              {t('storyTitle')}
            </h2>
            <p className="mt-5 text-base leading-7 text-slate-600 dark:text-slate-300">{t('storyBody1')}</p>
            <p className="mt-4 text-base leading-7 text-slate-600 dark:text-slate-300">{t('storyBody2')}</p>
          </motion.div>
        </div>
      </section>

      <section className="bg-white px-5 py-14 dark:bg-[#0d1e2e] sm:py-16 lg:px-8 lg:py-20">
        <div className="mx-auto grid max-w-7xl gap-6 lg:grid-cols-2 lg:gap-8">
          <motion.article {...reveal()} className="group flex h-full flex-col overflow-hidden rounded-[1.7rem] border border-[#e9e4da] bg-[#FBF9F4] shadow-sm dark:border-slate-700 dark:bg-[#14283b]">
            <div className="relative aspect-[16/8] overflow-hidden bg-slate-100 dark:bg-slate-800">
              <img src={missionImage} alt={t('missionImageAlt')} loading="lazy" className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.035] motion-reduce:transform-none motion-reduce:transition-none" />
            </div>
            <div className="flex flex-1 flex-col p-6 sm:p-8">
              <div className="grid h-12 w-12 place-items-center rounded-2xl bg-[#D4A853]/20 text-[#76571F] dark:text-[#E5C883]">
                <HeartHandshake size={24} aria-hidden="true" />
              </div>
              <p className="mt-5 text-xs font-bold uppercase tracking-[.2em] text-[#80601f] dark:text-[#e9c477]">{t('missionEyebrow')}</p>
              <h2 id="about-mission-title" className="mt-2 text-2xl font-bold leading-tight tracking-tight text-[#102A43] dark:text-white sm:text-3xl">
                {t('missionTitle')}
              </h2>
              <p className="mt-4 flex-1 text-base leading-7 text-slate-600 dark:text-slate-300">{t('missionBody')}</p>
            </div>
          </motion.article>

          <motion.article {...reveal(0.08)} className="group flex h-full flex-col overflow-hidden rounded-[1.7rem] border border-[#e9e4da] bg-[#FBF9F4] shadow-sm dark:border-slate-700 dark:bg-[#14283b]">
            <div className="relative aspect-[16/8] overflow-hidden bg-slate-100 dark:bg-slate-800">
              <img src={visionImage} alt={t('visionImageAlt')} loading="lazy" className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.035] motion-reduce:transform-none motion-reduce:transition-none" />
            </div>
            <div className="flex flex-1 flex-col p-6 sm:p-8">
              <div className="grid h-12 w-12 place-items-center rounded-2xl bg-[#D4A853]/20 text-[#76571F] dark:text-[#E5C883]">
                <Compass size={24} aria-hidden="true" />
              </div>
              <p className="mt-5 text-xs font-bold uppercase tracking-[.2em] text-[#80601f] dark:text-[#e9c477]">{t('visionEyebrow')}</p>
              <h2 id="about-vision-title" className="mt-2 text-2xl font-bold leading-tight tracking-tight text-[#102A43] dark:text-white sm:text-3xl">
                {t('visionTitle')}
              </h2>
              <p className="mt-4 flex-1 text-base leading-7 text-slate-600 dark:text-slate-300">{t('visionBody')}</p>
            </div>
          </motion.article>
        </div>
      </section>
    </div>
  );
};

export default AboutPage;
