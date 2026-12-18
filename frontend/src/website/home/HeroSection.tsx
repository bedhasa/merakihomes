import React, { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { useTranslations } from 'next-intl';
import { HeroVideoBackground } from '../../components/HeroVideoBackground';
import { useTheme } from '../../contexts/ThemeContext';

interface HeroSectionProps {
  onBookNow: () => void;
  onExploreServices: () => void;
}

export const HeroSection: React.FC<HeroSectionProps> = ({ onBookNow, onExploreServices }) => {
  const t = useTranslations('home');
  const tCommon = useTranslations('common');
  const { isDarkMode } = useTheme();
  const reduceMotion = useReducedMotion();
  const [heroTextBlur, setHeroTextBlur] = useState(0);
  const handleVideoTimeUpdate = (time: number) => {
    // The spray hits at about 0.8s; the wipe clears the glass from about 1.8s to 4.6s.
    const blur = time < 0.8
      ? 0
      : time < 1.3
        ? ((time - 0.8) / 0.5) * 5
        : time < 1.8
          ? 5
          : Math.max(0, 5 * (1 - (time - 1.8) / 2.8));
    setHeroTextBlur(Math.round(blur * 10) / 10);
  };
  const enter = (delay = 0) =>
    reduceMotion
      ? { initial: false as const, animate: { opacity: 1 } }
      : {
          initial: { opacity: 0 },
          animate: { opacity: 1 },
          transition: { duration: 0.55, delay, ease: 'easeOut' as const },
        };

  return (
    <section
      aria-labelledby="home-hero-title"
      className={`relative isolate overflow-hidden pt-[68px] transition-colors duration-500 sm:pt-[76px] lg:min-h-[600px] lg:pt-20 ${isDarkMode ? 'bg-[#071a30]' : 'bg-[#FBF9F4]'}`}
    >
      {/* Full-width background video. Text is white in both themes because it always sits on the dark scrim. */}
      <HeroVideoBackground
        posterSrc="/media/who-we-are-poster.webp"
        webmSrc=""
        mp4Src="/videos/who-we-are.mp4"
        onTimeUpdate={handleVideoTimeUpdate}
        className={`min-h-[500px] transition-colors duration-500 sm:min-h-[540px] lg:min-h-[min(600px,calc(100svh-4rem))] ${isDarkMode ? 'bg-[#071a30]' : 'bg-[#FBF9F4]'}`}
        mediaClassName="object-[66%_center] sm:object-[68%_center] lg:object-[70%_center]"
        overlayClassName={
          isDarkMode
            ? 'bg-[linear-gradient(0deg,rgba(5,22,42,.82)_0%,rgba(5,22,42,.56)_37%,rgba(5,22,42,.06)_100%)] sm:bg-[linear-gradient(90deg,rgba(5,22,42,.84)_0%,rgba(5,22,42,.62)_30%,rgba(5,22,42,.2)_58%,rgba(5,22,42,.02)_100%)]'
            : 'bg-[linear-gradient(0deg,rgba(251,249,244,.88)_0%,rgba(251,249,244,.62)_39%,rgba(251,249,244,.05)_100%)] sm:bg-[linear-gradient(90deg,rgba(251,249,244,.88)_0%,rgba(251,249,244,.66)_30%,rgba(251,249,244,.24)_58%,rgba(251,249,244,.03)_100%)]'
        }
      >
        <div className="relative z-10 mx-auto flex min-h-[500px] max-w-7xl items-center px-5 pb-20 pt-10 sm:min-h-[540px] sm:px-8 sm:pb-24 lg:min-h-[min(600px,calc(100svh-4rem))] lg:px-10 lg:pb-24">
          <div className="flex w-full max-w-[620px] flex-col items-start py-4 sm:py-8 lg:py-10">
            <motion.h1
              {...enter(0.08)}
              id="home-hero-title"
              style={{ filter: heroTextBlur > 0 ? `blur(${heroTextBlur}px)` : undefined }}
              className={`meraki-heading max-w-[680px] text-[clamp(2.35rem,6.1vw,5.25rem)] font-semibold leading-[1.08] tracking-[-0.045em] transition-[color,filter] duration-300 ease-out sm:leading-[1.08] ${isDarkMode ? 'text-white' : 'text-[#102A43]'}`}
            >
              <span className="mb-2 block text-[clamp(1.05rem,1.8vw,1.4rem)] font-medium tracking-[0.035em] text-[#D4A853] [text-shadow:none]">
                Meraki<span className={isDarkMode ? 'text-white' : 'text-[#102A43]'}> Services</span>
              </span>
              <span className="block">
                Your{' '}
                <span className="relative isolate inline-block whitespace-nowrap px-[0.045em]">
                  <span className="absolute inset-x-[-0.045em] bottom-[0.08em] z-0 h-[0.34em] -rotate-[1.5deg] rounded-[42%_12%_28%_9%] bg-[#D4A853]/75" />
                  <span className="relative z-10">Home,</span>
                </span>{' '}
                Our{' '}
                <span className="relative inline-block whitespace-nowrap">
                  <span>Priority</span>
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 240 18"
                    preserveAspectRatio="none"
                    className="pointer-events-none absolute -bottom-[0.14em] left-0 h-[0.18em] w-full overflow-visible"
                  >
                    <motion.path
                      d="M2 9 C14 2 26 2 38 9 S62 16 74 9 S98 2 110 9 S134 16 146 9 S170 2 182 9 S206 16 218 9 S230 4 238 8"
                      animate={
                        reduceMotion
                          ? undefined
                          : {
                              d: [
                                'M2 9 C14 2 26 2 38 9 S62 16 74 9 S98 2 110 9 S134 16 146 9 S170 2 182 9 S206 16 218 9 S230 4 238 8',
                                'M2 9 C14 16 26 16 38 9 S62 2 74 9 S98 16 110 9 S134 2 146 9 S170 16 182 9 S206 2 218 9 S230 14 238 10',
                                'M2 9 C14 2 26 2 38 9 S62 16 74 9 S98 2 110 9 S134 16 146 9 S170 2 182 9 S206 16 218 9 S230 4 238 8',
                              ],
                            }
                      }
                      transition={{ duration: 3.8, ease: 'easeInOut', repeat: Infinity }}
                      fill="none"
                      stroke="#D4A853"
                      strokeWidth="3"
                      strokeLinecap="round"
                      vectorEffect="non-scaling-stroke"
                    />
                  </svg>
                </span>
              </span>
            </motion.h1>

            <motion.p
              {...enter(0.16)}
              style={{ filter: heroTextBlur > 0 ? `blur(${heroTextBlur}px)` : undefined }}
              className={`meraki-copy mt-5 max-w-[460px] text-base leading-7 transition-colors duration-500 sm:mt-6 sm:text-lg sm:leading-8 ${isDarkMode ? 'text-white/90' : 'text-[#334155]'}`}
            >
              {t('heroSubtitle')}
            </motion.p>

            <motion.div
              {...enter(0.24)}
              className="mt-7 flex w-full flex-col gap-3 sm:mt-9 sm:w-auto sm:flex-row sm:gap-4"
            >
              <motion.button
                onClick={onBookNow}
                whileHover={
                  reduceMotion ? undefined : { y: -2, boxShadow: '0 10px 22px rgba(16,42,67,0.17)' }
                }
                whileTap={reduceMotion ? undefined : { scale: 0.98 }}
                className="group inline-flex min-h-12 w-full items-center justify-center gap-2.5 rounded-full bg-[#E9BD68] px-7 py-3 text-sm font-bold text-[#102A43] shadow-lg shadow-black/15 transition-shadow duration-300 hover:bg-[#f2ca7e] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#D4A853]/45 sm:w-auto"
              >
                {tCommon('bookNow')}
                <ArrowRight
                  size={17}
                  aria-hidden="true"
                  className="transition-transform duration-300 group-hover:translate-x-1"
                />
              </motion.button>
              <motion.button
                onClick={onExploreServices}
                whileHover={reduceMotion ? undefined : { y: -2, boxShadow: '0 8px 18px rgba(0,0,0,0.25)' }}
                whileTap={reduceMotion ? undefined : { scale: 0.98 }}
                className={`inline-flex min-h-12 w-full items-center justify-center rounded-full px-7 py-3 text-sm font-semibold shadow-sm backdrop-blur-sm transition-colors duration-300 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#D4A853]/45 sm:w-auto ${isDarkMode ? 'border border-white/65 bg-white/10 text-white hover:bg-white/20' : 'border border-[#102A43]/30 bg-white/55 text-[#102A43] hover:bg-white/90'}`}
              >
                {t('heroCtaExplore')}
              </motion.button>
            </motion.div>
          </div>
        </div>
        <svg
          aria-hidden="true"
          viewBox="0 0 1440 110"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-x-0 bottom-0 z-20 h-12 w-full sm:h-[68px] lg:h-[82px]"
        >
          <path
            d="M0 0 C120 54 205 91 360 68 C485 50 535 18 660 28 C805 40 870 75 1035 61 C1195 48 1300 10 1440 0 L1440 110 L0 110 Z"
            fill={isDarkMode ? '#0b1724' : '#FBF9F4'}
          />
          <path
            d="M0 1 C120 55 205 92 360 69 C455 55 508 34 575 23"
            fill="none"
            stroke="#D4A853"
            strokeOpacity=".72"
            strokeWidth="2"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
      </HeroVideoBackground>
    </section>
  );
};
