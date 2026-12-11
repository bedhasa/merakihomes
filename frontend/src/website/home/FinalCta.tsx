import React from 'react';
import { ArrowRight, CheckCircle2, Phone } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { useTranslations } from 'next-intl';
import { useTheme } from '../../contexts/ThemeContext';

interface FinalCtaProps {
  onBookNow: () => void;
  onContactUs: () => void;
}

export const FinalCta: React.FC<FinalCtaProps> = ({ onBookNow, onContactUs }) => {
  const t = useTranslations('finalCta');
  const tCommon = useTranslations('common');
  const { isDarkMode } = useTheme();
  const reduceMotion = useReducedMotion();

  return (
    <section className="py-14 sm:py-16 lg:py-24 bg-[#FBF9F4] dark:bg-[#0b1724] transition-colors duration-500">
      <div className="mx-auto max-w-7xl px-4 sm:px-5 lg:px-8">
        <motion.div
          initial={reduceMotion ? false : { opacity: 0, scale: 0.98 }}
          whileInView={reduceMotion ? undefined : { opacity: 1, scale: 1 }}
          viewport={{ once: true, margin: '-50px' }}
          transition={{ duration: reduceMotion ? 0 : 0.35 }}
          className={`relative overflow-hidden rounded-2xl px-5 py-10 text-center shadow-xl transition-colors duration-500 sm:rounded-3xl sm:px-10 sm:py-14 lg:px-14 lg:py-20 ${isDarkMode ? 'bg-[#102A43] dark:bg-[#14283b] shadow-[#102A43]/20' : 'border border-[#e9e4da] bg-white shadow-[#102A43]/10'}`}
        >
          <div
            aria-hidden="true"
            className="absolute top-0 right-0 -translate-y-1/2 translate-x-1/3 h-56 w-56 rounded-full bg-[#D4A853]/20 blur-3xl pointer-events-none sm:h-96 sm:w-96"
          />
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute bottom-0 left-0 h-56 w-56 -translate-x-1/3 translate-y-1/2 rounded-full blur-3xl sm:h-96 sm:w-96 ${isDarkMode ? 'bg-[#173A58]' : 'bg-[#D4A853]/10'}`}
          />

          <div className="relative z-10 max-w-3xl mx-auto">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#D4A853]/40 bg-[#D4A853]/15 px-4 py-1.5 backdrop-blur-md mb-6">
              <span className={`text-xs font-semibold tracking-wide sm:text-sm ${isDarkMode ? 'text-[#D4A853]' : 'text-[#8C6A2F]'}`}>
                {t('eyebrow')}
              </span>
            </div>

            <h2 className={`text-3xl font-black leading-tight tracking-tight transition-colors duration-500 sm:text-4xl lg:text-5xl ${isDarkMode ? 'text-white' : 'text-[#102A43]'}`}>
              {t('title')}
            </h2>

            <p className={`mx-auto mt-5 max-w-2xl text-base leading-relaxed transition-colors duration-500 sm:text-lg lg:text-xl ${isDarkMode ? 'text-white/85' : 'text-slate-600'}`}>
              {t('subtitle')}
            </p>

            <div className="mt-7 flex flex-col sm:flex-row items-center justify-center gap-3 sm:mt-10 sm:gap-4">
              <button
                onClick={onBookNow}
                className="w-full sm:w-auto inline-flex min-h-12 items-center justify-center gap-3 rounded-xl bg-[#D4A853] px-7 py-3 text-sm font-bold text-[#102A43] shadow-xl shadow-[#D4A853]/25 hover:bg-[#e0b764] hover:shadow-2xl hover:scale-[1.02] active:scale-[0.98] transition-all motion-reduce:transform-none motion-reduce:transition-none sm:min-h-14 sm:rounded-2xl sm:px-9 sm:py-4 sm:text-base"
              >
                <span>{tCommon('bookNow')}</span>
                <ArrowRight size={18} />
              </button>

              <button
                onClick={onContactUs}
                className={`inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl px-7 py-3 text-sm font-semibold backdrop-blur-md transition-all active:scale-[0.98] sm:min-h-14 sm:w-auto sm:rounded-2xl sm:px-8 sm:py-4 sm:text-base ${isDarkMode ? 'border border-white/30 bg-white/10 text-white hover:border-white/50 hover:bg-white/20' : 'border border-[#102A43]/20 bg-[#102A43]/5 text-[#102A43] hover:bg-[#102A43]/10'}`}
              >
                <span>{t('contactUs')}</span>
              </button>
            </div>

            <div className={`mt-7 flex flex-col items-start justify-center gap-3 border-t pt-6 text-left text-xs transition-colors duration-500 sm:mt-10 sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-8 sm:gap-y-3 sm:pt-8 sm:text-center sm:text-sm ${isDarkMode ? 'border-white/10 text-white/85' : 'border-slate-200 text-slate-600'}`}>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 size={16} className="text-[#D4A853]" />
                <span>{t('assuranceFree')}</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 size={16} className="text-[#D4A853]" />
                <span>{t('assuranceVerified')}</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 size={16} className="text-[#D4A853]" />
                <span>{t('assuranceGuarantee')}</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Phone size={15} className="text-[#D4A853]" />
                <span>{t('assuranceCoordinator')}</span>
              </span>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
};
