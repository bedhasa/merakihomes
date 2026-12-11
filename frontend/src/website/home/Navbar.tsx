import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Briefcase,
  CalendarCheck,
  Grid2X2,
  Home,
  Info,
  Mail,
  Menu,
  Moon,
  ShieldCheck,
  Sun,
  UserRound,
  X,
} from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useTranslations } from 'next-intl';
import { useTheme } from '../../contexts/ThemeContext';
import { LanguageSwitcher } from '../../components/LanguageSwitcher';
import { Link } from '../../i18n/navigation';
import { BrandMark } from './BrandMark';
import { getCustomerAccount } from '@shared/api';

export interface NavbarProps {
  currentPage: string;
  onPageChange: (pageId: string) => void;
  onBookNow: () => void;
  isTransparentTop?: boolean;
}

const navLinkIds = ['home', 'services', 'about', 'trust', 'contact'] as const;

const navIcons: Record<(typeof navLinkIds)[number], React.ComponentType<{ size?: number; className?: string }>> = {
  home: Home,
  services: Grid2X2,
  about: Info,
  trust: ShieldCheck,
  contact: Mail,
};

export const Navbar: React.FC<NavbarProps> = ({ currentPage, onPageChange, onBookNow, isTransparentTop = false }) => {
  const t = useTranslations('nav');
  const tCommon = useTranslations('common');
  const { isDarkMode, toggleTheme } = useTheme();
  const [scrolled, setScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [customerSignedIn, setCustomerSignedIn] = useState(false);
  const reduceMotion = useReducedMotion();
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const mobileMenuRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let active = true;
    void getCustomerAccount()
      .then(() => {
        if (active) setCustomerSignedIn(true);
      })
      .catch(() => {
        if (active) setCustomerSignedIn(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMobileMenuOpen(false);
        menuButtonRef.current?.focus();
      }
    };
    const handleOutsidePress = (event: PointerEvent) => {
      if (
        event.target instanceof Node &&
        !mobileMenuRef.current?.contains(event.target) &&
        !menuButtonRef.current?.contains(event.target)
      ) {
        setMobileMenuOpen(false);
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('pointerdown', handleOutsidePress);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('pointerdown', handleOutsidePress);
    };
  }, [mobileMenuOpen]);

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 12);
    window.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const goToPage = (id: string) => {
    onPageChange(id);
    setMobileMenuOpen(false);
  };

  const themeLabel = isDarkMode ? t('ariaThemeLight') : t('ariaThemeDark');
  const homeAtTop = isTransparentTop && !scrolled;
  const navyOverlay = homeAtTop && isDarkMode;

  return (
    <motion.header
      initial={{ y: -16, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: reduceMotion ? 0 : 0.25, ease: 'easeOut' }}
      className={`fixed inset-x-0 top-0 z-50 flex h-68px items-center border-b-0 backdrop-blur-2xl transition-colors duration-300 sm:h-[76px] xl:h-20 ${
        isDarkMode
          ? scrolled
            ? 'bg-[#0D2238]/55 shadow-[0_8px_30px_-20px_rgba(0,0,0,0.7)]'
            : 'bg-[#071a30]/30'
          : scrolled
            ? 'bg-white/55 shadow-[0_8px_30px_-20px_rgba(16,42,67,0.25)]'
            : 'bg-[#FBF9F4]/30'
      }`}
    >
      <div className="mx-auto grid w-full max-w-90rem grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 sm:px-6 xl:grid-cols-[auto_minmax(0,1fr)_auto] xl:gap-5 xl:px-10 2xl:px-12">
        {/* Brand */}
        <button
          onClick={() => goToPage('home')}
          className="group -ml-1 flex min-w-0 justify-self-start rounded-xl py-1 pr-1 transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4A853] xl:-ml-2"
          aria-label={t('ariaHome')}
        >
          <BrandMark onNavy={isDarkMode} />
        </button>

        {/* Desktop Navigation */}
        <nav
          className="hidden items-center justify-self-center gap-1 xl:flex"
          aria-label={t('mainNav')}
        >
          {navLinkIds.map((id) => {
            const active = currentPage === id;
            const Icon = navIcons[id];
            return (
              <button
                key={id}
                onClick={() => goToPage(id)}
                aria-current={active ? 'page' : undefined}
                className={`group relative inline-flex min-h-10 items-center gap-2 whitespace-nowrap rounded-lg bg-transparent px-3 text-sm font-medium transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4A853] ${
                  active
                    ? 'text-[#8C6A2F] dark:text-[#E9BD68]'
                    : navyOverlay
                      ? 'text-white/85 hover:text-white'
                      : 'text-slate-600 hover:text-[#102A43] dark:text-slate-300 dark:hover:text-white'
                }`}
              >
                <Icon
                  size={16}
                  aria-hidden="true"
                  className={`transition-colors ${
                    active
                      ? 'text-[#E9BD68]'
                      : 'text-slate-400 group-hover:text-[#102A43] dark:text-slate-400 dark:group-hover:text-white'
                  }`}
                />
                {t(id)}
              </button>
            );
          })}

          <Link
            href="/careers"
            aria-current={currentPage === 'careers' ? 'page' : undefined}
            className={`group relative inline-flex min-h-10 items-center gap-2 whitespace-nowrap rounded-lg bg-transparent px-3 text-sm font-medium transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4A853] ${
              currentPage === 'careers'
                ? 'text-[#8C6A2F] dark:text-[#E9BD68]'
                : navyOverlay
                  ? 'text-white/85 hover:text-white'
                  : 'text-slate-600 hover:text-[#102A43] dark:text-slate-300 dark:hover:text-white'
            }`}
          >
            <Briefcase
              size={15}
              aria-hidden="true"
              className={`transition-colors ${
                currentPage === 'careers'
                  ? 'text-[#D4A853]'
                  : 'text-slate-400 group-hover:text-[#102A43] dark:text-slate-400 dark:group-hover:text-white'
              }`}
            />
            Careers
          </Link>
        </nav>

        {/* Desktop Actions */}
        <div className="hidden items-center justify-self-end gap-2 xl:flex 2xl:gap-3">
          <LanguageSwitcher compact className="mr-1" />

          {customerSignedIn ? (
            <Link href="/my-account" className={`inline-flex min-h-10 items-center gap-2 whitespace-nowrap rounded-lg px-2.5 text-sm font-medium transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4A853] dark:text-slate-100 dark:hover:bg-white/5 ${navyOverlay ? 'text-white hover:bg-white/10 dark:text-white' : 'text-[#102A43]'}`}>
              <UserRound size={15} aria-hidden="true" className="text-[#8C6A2F] dark:text-[#D4A853]" />
              {t('customerPortal')}
            </Link>
          ) : (
            <Link href="/login" className={`inline-flex min-h-10 items-center gap-2 whitespace-nowrap rounded-lg px-2.5 text-sm font-medium transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4A853] dark:text-slate-100 dark:hover:bg-white/5 ${navyOverlay ? 'text-white hover:bg-white/10 dark:text-white' : 'text-[#102A43]'}`}>
              <UserRound size={15} aria-hidden="true" className="text-[#8C6A2F] dark:text-[#D4A853]" />
              {t('signIn')}
            </Link>
          )}

          <button
            onClick={toggleTheme}
            aria-label={themeLabel}
            title={themeLabel}
            className={`grid h-10 w-10 place-items-center rounded-lg transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4A853] dark:text-white dark:hover:bg-white/5 ${navyOverlay ? 'text-white hover:bg-white/10' : 'text-[#102A43]'}`}
          >
            {isDarkMode ? <Sun size={17} aria-hidden="true" /> : <Moon size={17} aria-hidden="true" />}
          </button>

          <button
            onClick={onBookNow}
            className="group inline-flex min-h-10 items-center gap-2 whitespace-nowrap rounded-lg bg-[#D4A853] px-4 py-2 text-sm font-semibold text-[#102A43] transition-colors duration-150 hover:bg-[#E2B866] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#102A43] focus-visible:ring-offset-2"
          >
            <CalendarCheck size={16} aria-hidden="true" />
            {tCommon('bookNow')}
            <ArrowRight
              size={15}
              aria-hidden="true"
              className="transition-transform duration-200 group-hover:translate-x-0.5"
            />
          </button>
        </div>

        {/* Mobile Controls */}
        <div className="flex shrink-0 items-center gap-1.5 xl:hidden">
          <LanguageSwitcher compact />
          <button
            onClick={toggleTheme}
            aria-label={themeLabel}
            title={themeLabel}
            className={`grid h-10 w-10 place-items-center rounded-full border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4A853] ${navyOverlay ? 'border-white/25 bg-white/10 text-white hover:bg-white/20' : 'border-slate-200/80 bg-white/70 text-[#102A43] hover:bg-slate-100 dark:border-white/10 dark:bg-white/5 dark:text-white dark:hover:bg-white/10'}`}
          >
            {isDarkMode ? <Sun size={18} aria-hidden="true" /> : <Moon size={18} aria-hidden="true" />}
          </button>
          <button
            ref={menuButtonRef}
            onClick={() => setMobileMenuOpen((value) => !value)}
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-site-navigation"
            aria-label={mobileMenuOpen ? t('ariaCloseMenu') : t('ariaOpenMenu')}
            className={`grid h-10 w-10 shrink-0 place-items-center rounded-full border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4A853] ${navyOverlay ? 'border-white/25 bg-white/10 text-white hover:bg-white/20' : 'border-slate-200/80 bg-white/70 text-[#102A43] hover:bg-slate-100 dark:border-white/10 dark:bg-white/5 dark:text-white dark:hover:bg-white/10'}`}
          >
            {mobileMenuOpen ? <X size={21} /> : <Menu size={21} />}
          </button>
        </div>
      </div>

      {/* Mobile Dropdown Navigation */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={reduceMotion ? false : { opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={reduceMotion ? undefined : { opacity: 0, height: 0 }}
            transition={{ duration: reduceMotion ? 0 : 0.18 }}
            className="absolute left-0 right-0 top-[68px] max-h-[calc(100dvh-68px)] overflow-y-auto overscroll-contain border-0 bg-white/85 shadow-xl backdrop-blur-xl sm:top-[76px] sm:max-h-[calc(100dvh-76px)] xl:top-20 xl:max-h-[calc(100dvh-80px)] xl:hidden dark:bg-[#0D2238]/85"
          >
            <nav
              ref={mobileMenuRef}
              id="mobile-site-navigation"
              className="mx-auto max-w-7xl space-y-1 px-4 py-4 sm:px-6"
              aria-label={t('mobileNav')}
            >
              {navLinkIds.map((id) => {
                const active = currentPage === id;
                const Icon = navIcons[id];
                return (
                  <button
                    key={id}
                    onClick={() => goToPage(id)}
                    aria-current={active ? 'page' : undefined}
                    className={`flex min-h-11 w-full items-center gap-3 rounded-xl px-3.5 text-left text-base transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4A853] ${
                      active
                        ? 'font-semibold text-[#8C6A2F] dark:text-[#E9BD68]'
                        : 'text-slate-700 hover:text-[#102A43] dark:text-slate-200 dark:hover:text-white'
                    }`}
                  >
                    <Icon
                      size={18}
                      aria-hidden="true"
                      className={active ? 'text-[#D4A853]' : 'text-slate-400 dark:text-slate-400'}
                    />
                    {t(id)}
                  </button>
                );
              })}

              <Link
                href="/careers"
                onClick={() => setMobileMenuOpen(false)}
                aria-current={currentPage === 'careers' ? 'page' : undefined}
                className={`flex min-h-11 w-full items-center gap-3 rounded-xl px-3.5 text-base transition-colors ${
                  currentPage === 'careers'
                    ? 'font-semibold text-[#8C6A2F] dark:text-[#E9BD68]'
                    : 'text-slate-700 hover:text-[#102A43] dark:text-slate-200 dark:hover:text-white'
                }`}
              >
                <Briefcase
                  size={18}
                  aria-hidden="true"
                  className={currentPage === 'careers' ? 'text-[#D4A853]' : 'text-slate-400 dark:text-slate-400'}
                />
                Careers
              </Link>

              <div className="my-2 border-t border-slate-200/70 pt-2 dark:border-white/10">
                {customerSignedIn ? (
                  <Link href="/my-account" onClick={() => setMobileMenuOpen(false)} className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3.5 text-left text-base font-medium text-[#102A43] hover:bg-slate-50 dark:text-slate-100 dark:hover:bg-white/10">
                    <UserRound size={18} aria-hidden="true" className="text-[#8C6A2F] dark:text-[#D4A853]" />
                    {t('customerPortal')}
                  </Link>
                ) : (
                  <Link href="/login" onClick={() => setMobileMenuOpen(false)} className="flex min-h-11 items-center gap-3 rounded-xl px-3.5 text-base font-medium text-[#102A43] hover:bg-slate-50 dark:text-slate-100 dark:hover:bg-white/10">
                    <UserRound size={18} aria-hidden="true" className="text-[#8C6A2F] dark:text-[#D4A853]" />
                    {t('signIn')}
                  </Link>
                )}
              </div>

              <button
                onClick={() => {
                  setMobileMenuOpen(false);
                  onBookNow();
                }}
                className="mt-2 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#D4A853] to-[#C29238] px-4 py-3 text-base font-bold text-[#102A43] shadow-md shadow-[#D4A853]/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#102A43] focus-visible:ring-offset-2"
              >
                <CalendarCheck size={18} aria-hidden="true" />
                {tCommon('bookNow')}
                <ArrowRight size={17} aria-hidden="true" />
              </button>
            </nav>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.header>
  );
};
