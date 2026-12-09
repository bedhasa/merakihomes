import React from 'react';
import { ArrowRight, CheckCircle2, Phone } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { useTranslations } from 'next-intl';

interface FinalCtaProps {
  onBookNow: () => void;
  onContactUs: () => void;
}

export const FinalCta: React.FC<FinalCtaProps> = ({ onBookNow, onContactUs }) => {
  const t = useTranslations('finalCta');
  const tCommon = useTranslations('common');
  const reduceMotion = useReducedMotion();

  return (
    <section className="py-14 sm:py-16 lg:py-24 bg-[#F8FAFC] dark:bg-[#0b1724] transition-colors duration-300">
      <div className="mx-auto max-w-7xl px-4 sm:px-5 lg:px-8">
        <motion.div
          initial={reduceMotion ? false : { opacity: 0, scale: 0.98 }}
          whileInView={reduceMotion ? undefined : { opacity: 1, scale: 1 }}
          viewport={{ once: true, margin: '-50px' }}
          transition={{ duration: reduceMotion ? 0 : 0.35 }}
          className="relative overflow-hidden rounded-2xl bg-[#102A43] dark:bg-[#14283b] px-5 py-10 text-center shadow-xl shadow-[#102A43]/20 sm:rounded-3xl sm:px-10 sm:py-14 lg:px-14 lg:py-20"
        >
          <div
            aria-hidden="true"
            className="absolute top-0 right-0 -translate-y-1/2 translate-x-1/3 h-56 w-56 rounded-full bg-[#D4A853]/20 blur-3xl pointer-events-none sm:h-96 sm:w-96"
          />
          <div
            aria-hidden="true"
            className="absolute bottom-0 left-0 translate-y-1/2 -translate-x-1/3 h-56 w-56 rounded-full bg-[#173A58] blur-3xl pointer-events-none sm:h-96 sm:w-96"
          />

          <div className="relative z-10 max-w-3xl mx-auto">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#D4A853]/40 bg-[#D4A853]/15 px-4 py-1.5 backdrop-blur-md mb-6">
              <span className="text-xs sm:text-sm font-semibold tracking-wide text-[#D4A853]">
                {t('eyebrow')}
              </span>
            </div>

            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-black text-white tracking-tight leading-tight">
              {t('title')}
            </h2>

            <p className="mt-5 text-base sm:text-lg lg:text-xl text-white/85 leading-relaxed max-w-2xl mx-auto">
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
                className="w-full sm:w-auto inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-white/30 bg-white/10 px-7 py-3 text-sm font-semibold text-white backdrop-blur-md hover:bg-white/20 hover:border-white/50 active:scale-[0.98] transition-all sm:min-h-14 sm:rounded-2xl sm:px-8 sm:py-4 sm:text-base"
              >
                <span>{t('contactUs')}</span>
              </button>
            </div>

            <div className="mt-7 pt-6 border-t border-white/10 flex flex-col items-start justify-center gap-3 text-left text-xs text-white/85 sm:mt-10 sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-8 sm:gap-y-3 sm:pt-8 sm:text-sm sm:text-center">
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
