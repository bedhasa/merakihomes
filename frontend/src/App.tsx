'use client';

import React, { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import { ArrowLeft, LogIn, Moon, Sun, Send, UserRound } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { getCustomerAccount, getServiceDetails, getServices, postBooking, BookingRequestPayload, setApiLocale } from '@shared/api';
import { MarketingView } from './website/MarketingView';
import { CustomerAuthPage, CustomerAccountPage } from './booking/CustomerAccountPage';
import { ForgotPasswordPage, ResetPasswordPage } from './booking/CustomerPasswordReset';
import { RequestStatusLookup } from './booking/RequestStatusLookup';
import { ChapaPaymentReturnPage } from './booking/ChapaPaymentReturnPage';
import { useTheme } from './contexts/ThemeContext';
import { ChatWidget } from './assistant/ChatWidget';
import { BrandMark } from './website/home/BrandMark';
import { LanguageSwitcher } from './components/LanguageSwitcher';
import { PrimaryButton } from './components/PrimaryButton';
import { Link, useRouter } from './i18n/navigation';
import { splitPathAndSearch, stripLocalePrefix } from './i18n/path';
import { NotificationBell } from '@shared/notifications/NotificationBell';
import { useNotificationLabels } from './notifications/useNotificationLabels';
import { WelcomeExperience } from './website/WelcomeExperience';
import { FeedbackWidget } from './website/FeedbackWidget';
import { WelcomeQrPage } from './website/WelcomeQrPage';

const RequestFlow = dynamic(() => import('./booking/RequestFlow').then((module) => module.RequestFlow), {
  ssr: false,
  loading: () => <BookingLoading />,
});

function BookingLoading() {
  const t = useTranslations('booking');
  return (
    <div role="status" className="mx-auto max-w-5xl px-5 py-12 text-sm text-slate-600">
      {t('loadingExperience')}
    </div>
  );
}

function BookingStartGate({
  services,
  serviceId,
  categoryId,
  packageId,
  onDemand,
  onCatalogue,
}: {
  services: Awaited<ReturnType<typeof getServices>>;
  serviceId: string | null;
  categoryId: string | null;
  packageId: string | null;
  onDemand: () => void;
  onCatalogue: () => void;
}) {
  const [phase, setPhase] = useState<'confirmation' | 'type' | 'unavailable'>('confirmation');
  const [packageName, setPackageName] = useState('');
  const [serviceName, setServiceName] = useState('');
  const service = services.find((item) => item.id === serviceId);
  const categoryName = services.find((item) => item.category.id === categoryId)?.category.name;
  useEffect(() => {
    const timer = window.setTimeout(() => setPhase((current) => current === 'confirmation' ? 'type' : current), 5000);
    return () => window.clearTimeout(timer);
  }, []);
  useEffect(() => {
    if (!serviceId) return;
    let live = true;
    getServiceDetails(serviceId)
      .then(({ service: selectedService, packages }) => {
        if (!live) return;
        setServiceName(selectedService.name);
        setPackageName(packageId ? packages.find((item) => item.id === packageId)?.name || '' : '');
      })
      .catch(() => undefined);
    return () => { live = false; };
  }, [serviceId, packageId]);
  const title = service?.name || serviceName || (serviceId ? 'Loading selected service…' : categoryName || 'Selected service');
  const selected = packageName ? `${packageName} · ${title}` : title;
  return (
    <section className="mx-auto flex min-h-[60vh] max-w-2xl items-center px-5 py-12" aria-label="Booking options">
      <div className="w-full rounded-3xl border border-[#e9e4da] bg-white p-6 shadow-xl shadow-[#102A43]/10 sm:p-9" role="dialog" aria-modal="true" aria-labelledby="booking-gate-title" aria-live="polite">
        {phase === 'confirmation' ? <>
          <p className="text-xs font-bold uppercase tracking-[.16em] text-[#8C6A2F]">Booking selection</p>
          <h1 id="booking-gate-title" className="mt-3 text-2xl font-bold tracking-tight text-[#102A43] sm:text-3xl">You selected: {selected}</h1>
          <p className="mt-3 text-base leading-7 text-slate-600">Your service is ready to book. Continue to choose how you need it.</p>
          <div className="mt-6 h-1.5 overflow-hidden rounded-full bg-[#F4E9D2]" aria-hidden="true"><div className="h-full origin-left animate-[meraki-gate-progress_5s_linear_forwards] rounded-full bg-[#D4A853]" /></div>
          <button autoFocus onClick={() => setPhase('type')} className="meraki-button mt-6 w-full justify-center">Continue now</button>
        </> : phase === 'type' ? <>
          <p className="text-xs font-bold uppercase tracking-[.16em] text-[#8C6A2F]">{selected}</p>
          <h1 id="booking-gate-title" className="mt-3 text-2xl font-bold tracking-tight text-[#102A43] sm:text-3xl">What type of service do you need?</h1>
          <p className="mt-3 text-sm leading-6 text-slate-600">Choose the booking type to continue.</p>
          <div className="mt-6 grid gap-3 sm:grid-cols-2">
            <button autoFocus onClick={onDemand} className="min-h-14 rounded-xl bg-[#102A43] px-5 py-3 text-sm font-bold text-white hover:bg-[#173a59] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#D4A853]/50">On-Demand Service</button>
            <button onClick={() => setPhase('unavailable')} className="min-h-14 rounded-xl border border-[#D4A853] bg-[#FBF8F0] px-5 py-3 text-sm font-bold text-[#102A43] hover:bg-[#F4E9D2] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#D4A853]/50">Subscription / Recurring Service</button>
          </div>
          <button onClick={onCatalogue} className="mt-5 min-h-11 text-sm font-semibold text-[#102A43] underline underline-offset-4">Return to catalogue</button>
        </> : <>
          <p className="text-xs font-bold uppercase tracking-[.16em] text-[#8C6A2F]">Subscription services</p>
          <h1 id="booking-gate-title" className="mt-3 text-2xl font-bold tracking-tight text-[#102A43]">This feature is under development</h1>
          <p className="mt-3 text-sm leading-6 text-slate-600">Subscription bookings are not available yet. You can continue with an on-demand service or return to the catalogue.</p>
          <button autoFocus onClick={onDemand} className="meraki-button mt-6 w-full justify-center">Continue with On-Demand</button>
          <button onClick={onCatalogue} className="mt-3 min-h-11 w-full text-sm font-semibold text-[#102A43] underline underline-offset-4">Return to catalogue</button>
        </>}
      </div>
    </section>
  );
}

const pageByPath: Record<string, string> = {
  '/': 'home',
  '/about': 'about',
  '/services': 'services',
  '/team': 'team',
  '/trust': 'trust',
  '/contact': 'contact',
  '/faq': 'faq',
  '/blog': 'blog',
  '/careers': 'careers',
};
const pathByPage: Record<string, string> = {
  home: '/',
  about: '/about',
  services: '/services',
  team: '/team',
  trust: '/trust',
  contact: '/contact',
  faq: '/faq',
  blog: '/blog',
  careers: '/careers',
};

function TelegramContactButton() {
  return (
    <a
      href="https://t.me/bdhs_n"
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Chat with Meraki Services on Telegram"
      title="Chat with Meraki Services on Telegram"
      className="fixed bottom-24 right-6 z-[79] grid h-12 w-12 place-items-center rounded-full bg-[#229ED9] text-white shadow-lg shadow-slate-900/20 ring-2 ring-white transition hover:scale-105 hover:bg-[#168AC4] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#D4A853]/60 sm:bottom-28 sm:right-8 sm:h-14 sm:w-14"
    >
      <Send size={21} aria-hidden="true" />
      <span className="sr-only">Telegram: @bdhs_n</span>
    </a>
  );
}

export default function App({
  initialPath = '/',
  initialQuery = '',
}: {
  initialPath?: string;
  initialQuery?: string;
}) {
  const tNav = useTranslations('nav');
  const tCommon = useTranslations('common');
  const locale = useLocale();
  const notificationLabels = useNotificationLabels();
  const router = useRouter();

  useEffect(() => {
    setApiLocale(locale);
  }, [locale]);
  const [services, setServices] = useState<Awaited<ReturnType<typeof getServices>>>([]);
  const [customerSignedIn, setCustomerSignedIn] = useState(false);
  const [servicesState, setServicesState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [bookingSelection, setBookingSelection] = useState(() => {
    const query = new URLSearchParams(initialQuery);
    return { serviceId: query.get('service'), packageId: query.get('package'), categoryId: query.get('category'), requestDetails: query.get('request'), bookingIntent: query.get('bookingIntent') === '1' };
  });
  const [path, setPath] = useState(() => stripLocalePrefix(initialPath));
  const [routeQuery, setRouteQuery] = useState(initialQuery);
  const { isDarkMode, toggleTheme } = useTheme();

  useEffect(() => {
    let active = true;
    void getCustomerAccount()
      .then(() => { if (active) setCustomerSignedIn(true); })
      .catch(() => { if (active) setCustomerSignedIn(false); });
    return () => { active = false; };
  }, [path]);

  useEffect(() => {
    let live = true;
    // Service names/descriptions are localized by the API (Accept-Language), so refetch when the language changes.
    setApiLocale(locale);
    getServices()
      .then((s) => {
        if (live) {
          setServices(s);
          setServicesState('ready');
        }
      })
      .catch(() => {
        if (live) setServicesState('error');
      });
    return () => {
      live = false;
    };
  }, [locale]);

  useEffect(() => {
    setPath(stripLocalePrefix(initialPath));
    setRouteQuery(initialQuery);
    const query = new URLSearchParams(initialQuery);
    setBookingSelection({
      serviceId: query.get('service'),
      packageId: query.get('package'),
      categoryId: query.get('category'),
      requestDetails: query.get('request'),
      bookingIntent: query.get('bookingIntent') === '1',
    });
  }, [initialPath, initialQuery]);

  const navigate = (next: string) => {
    const { pathname, search, hash } = splitPathAndSearch(next);
    router.push(`${pathname}${search}${hash}`);
    setPath(pathname);
    setRouteQuery(search.startsWith('?') ? search.slice(1) : search);
    const query = new URLSearchParams(search);
    setBookingSelection({
      serviceId: query.get('service'),
      packageId: query.get('package'),
      categoryId: query.get('category'),
      requestDetails: query.get('request'),
      bookingIntent: query.get('bookingIntent') === '1',
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const submitBooking = (payload: BookingRequestPayload, key: string) => postBooking(payload, key);

  const serviceRoute = path.match(/^\/services\/([^/]+)$/);
  const categoryRoute = path.match(/^\/categories\/([^/]+)$/);
  const bookingRoute = path.match(/^\/booking\/([^/]+)$/);
  const marketingPage = serviceRoute
    ? 'service-detail'
    : categoryRoute
      ? 'category-detail'
      : pageByPath[path];
  const nonMarketing = Boolean(marketingPage === undefined);
  const customerPortalRoute = path.startsWith('/my-account');
  const authRoute = path === '/login' || path === '/register';
  const welcomeRoute = path === '/welcome';
  const welcomeQrRoute = path === '/welcome-qr';
  const welcomeParams = new URLSearchParams(routeQuery);
  const welcomeComplete = welcomeRoute && welcomeParams.get('registered') === '1';
  const giveawayResult = welcomeParams.get('giveaway');
  const themeLabel = isDarkMode ? tNav('ariaThemeLight') : tNav('ariaThemeDark');

  const Header = nonMarketing ? (
    <header id="app-nav" className="sticky top-0 z-30 border-b border-[#e9e4da]/80 bg-white/85 text-[#102A43] shadow-sm backdrop-blur-xl transition-colors dark:border-white/10 dark:bg-[#071a30]/90 dark:text-white">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-3 py-2 sm:gap-3 sm:px-5">
        <button
          onClick={() => navigate('/')}
          aria-label={tNav('home')}
          className="flex min-w-0 items-center gap-1.5 text-left sm:gap-2"
        >
          <ArrowLeft size={16} className="shrink-0" />
          <BrandMark onNavy={isDarkMode} compact />
          <small className="hidden text-[10px] text-slate-500 dark:text-white/65 sm:block">{tNav('customerPortal')}</small>
        </button>
        <nav className="flex shrink-0 items-center gap-0.5 sm:gap-2">
          <Link
            href="/services"
            className="hidden rounded-lg px-3 py-2 text-sm text-slate-600 transition hover:bg-[#102A43]/5 hover:text-[#102A43] dark:text-white/80 dark:hover:bg-white/10 dark:hover:text-white sm:inline"
          >
            {tNav('services')}
          </Link>
          <Link
            href="/track-booking"
            className="hidden rounded-lg px-3 py-2 text-sm text-slate-600 transition hover:bg-[#102A43]/5 hover:text-[#102A43] dark:text-white/80 dark:hover:bg-white/10 dark:hover:text-white sm:inline"
          >
            {tNav('trackRequest')}
          </Link>
          <LanguageSwitcher
            className="[&_button]:text-slate-600 dark:[&_button]:text-white [&_button[aria-pressed=true]]:bg-[#102A43] [&_button[aria-pressed=true]]:text-white dark:[&_button[aria-pressed=true]]:bg-white dark:[&_button[aria-pressed=true]]:text-[#102A43]"
            compact
          />
          {!authRoute && <NotificationBell
            audience="customer"
            locale={locale}
            labels={notificationLabels}
            onNavigate={navigate}
            tone={isDarkMode ? 'dark' : 'light'}
          />}
          {customerSignedIn ? (
            <Link href="/my-account" aria-label={tNav('customerPortal')} className="inline-flex min-h-10 items-center gap-2 rounded-lg px-3 text-sm text-slate-600 transition hover:bg-[#102A43]/5 dark:text-white/80 dark:hover:bg-white/10">
              <UserRound size={16} />
              <span className="hidden sm:inline">{tNav('customerPortal')}</span>
            </Link>
          ) : (
            <Link href="/login" aria-label={tNav('ariaSignIn')} className="inline-flex min-h-10 items-center gap-2 rounded-lg px-3 text-sm text-slate-600 transition hover:bg-[#102A43]/5 dark:text-white/80 dark:hover:bg-white/10">
              {customerPortalRoute ? <UserRound size={16} /> : <LogIn size={16} />}
              <span className="hidden sm:inline">{customerPortalRoute ? tNav('customerPortal') : tNav('signIn')}</span>
            </Link>
          )}
          <button
            onClick={toggleTheme}
            aria-label={themeLabel}
            className={`rounded-lg p-2 text-slate-600 transition hover:bg-[#102A43]/5 dark:text-white/80 dark:hover:bg-white/10 ${path !== '/booking' ? 'hidden sm:block' : ''}`}
          >
            {isDarkMode ? <Sun size={18} /> : <Moon size={18} />}
          </button>
          {path !== '/booking' && (
            <PrimaryButton onDark onClick={() => navigate('/booking')} className="ml-1 whitespace-nowrap px-4 sm:ml-2">
              {tCommon('bookNow')}
            </PrimaryButton>
          )}
        </nav>
      </div>
    </header>
  ) : null;

  if (welcomeQrRoute) return <WelcomeQrPage />;

  if (welcomeRoute) {
    return <><WelcomeExperience complete={welcomeComplete} giveawayResult={giveawayResult} onGetStarted={() => navigate('/register?welcome=1&showcase=1')} onWebsite={() => navigate('/')} /><ChatWidget showLauncher={false} /><TelegramContactButton /></>;
  }

  if (marketingPage) {
    return (
      <>
        <MarketingView
          services={services}
          servicesState={servicesState}
          selectedServiceId={serviceRoute ? decodeURIComponent(serviceRoute[1]) : undefined}
          selectedCategoryId={categoryRoute ? decodeURIComponent(categoryRoute[1]) : path === '/services' ? bookingSelection.categoryId || undefined : undefined}
          onServiceDetails={(id) => {
            const categoryId = services.find((item) => item.id === id)?.category.id;
            navigate(`/services/${encodeURIComponent(id)}${categoryId ? `?category=${encodeURIComponent(categoryId)}` : ''}`);
          }}
          onCategory={(id) => navigate(id ? `/services?category=${encodeURIComponent(id)}` : '/services')}
          onBookCategory={(id) => navigate('/booking?category=' + encodeURIComponent(id) + '&bookingIntent=1')}
          onBookService={(id, packageId, requestDetails) => {
            const query = new URLSearchParams();
            if (id) query.set('service', id);
            const serviceCategoryId = id ? services.find((item) => item.id === id)?.category.id : undefined;
            if (serviceCategoryId) query.set('category', serviceCategoryId);
            if (packageId) query.set('package', packageId);
            if (requestDetails) query.set('request', requestDetails);
            if (id) query.set('bookingIntent', '1');
            const search = query.toString();
            navigate(search ? `/booking?${search}` : '/booking');
          }}
          initialSubPage={marketingPage}
          onSubPageChange={(page) => navigate(page === 'services' && bookingSelection.categoryId ? `/services?category=${encodeURIComponent(bookingSelection.categoryId)}` : pathByPage[page] || '/')}
        />
        <TelegramContactButton />
        <FeedbackWidget />
        <ChatWidget />
      </>
    );
  }

  let content: React.ReactNode;
  if (path === '/booking' && bookingSelection.bookingIntent) {
    const continueOnDemand = () => {
      const query = new URLSearchParams();
      if (bookingSelection.serviceId) query.set('service', bookingSelection.serviceId);
      if (bookingSelection.packageId) query.set('package', bookingSelection.packageId);
      if (bookingSelection.categoryId) query.set('category', bookingSelection.categoryId);
      if (bookingSelection.requestDetails) query.set('request', bookingSelection.requestDetails);
      query.set('bookingType', 'on_demand');
      navigate(`/booking?${query.toString()}`);
    };
    content = <BookingStartGate
      services={services}
      serviceId={bookingSelection.serviceId}
      categoryId={bookingSelection.categoryId}
      packageId={bookingSelection.packageId}
      onDemand={continueOnDemand}
      onCatalogue={() => navigate(bookingSelection.categoryId ? `/services?category=${encodeURIComponent(bookingSelection.categoryId)}` : '/services')}
    />;
  } else if (path === '/booking') {
    content = (
      <RequestFlow
        key={`${bookingSelection.serviceId || ''}:${bookingSelection.packageId || ''}:${bookingSelection.categoryId || ''}:${bookingSelection.bookingIntent ? 'intent' : 'resume'}`}
        services={services}
        servicesState={servicesState}
        presetServiceId={bookingSelection.serviceId}
        presetPackageId={bookingSelection.packageId}
        presetCategoryId={bookingSelection.categoryId}
        presetRequestDetails={bookingSelection.requestDetails}
        onSubmit={submitBooking}
        onViewBookings={() => navigate('/track-booking')}
        onBack={() => navigate('/services')}
      />
    );
  } else if (path === '/track-booking' || bookingRoute) {
    content = (
      <RequestStatusLookup initialReference={bookingRoute ? decodeURIComponent(bookingRoute[1]) : ''} />
    );
  } else if (path === '/forgot-password') {
    content = <ForgotPasswordPage />;
  } else if (path === '/reset-password') {
    content = <ResetPasswordPage />;
  } else if (path === '/login' || path === '/register') {
    content = (
      <CustomerAuthPage
        mode={path === '/register' ? 'register' : 'login'}
        onSignedIn={() => { setCustomerSignedIn(true); navigate('/my-account'); }}
        showcase={path === '/register' && new URLSearchParams(routeQuery).get('showcase') === '1'}
        onRegistered={path === '/register' && new URLSearchParams(routeQuery).get('welcome') === '1' ? (result) => { setCustomerSignedIn(true); navigate(`/welcome?registered=1&giveaway=${result?.won ? 'won' : 'not-won'}`); } : undefined}
      />
    );
  } else if (path === '/my-account' || path === '/my-account/bookings' || path === '/my-account/locations' || path === '/my-account/settings') {
    content = (
      <CustomerAccountPage bookings={path.endsWith('/bookings')} locations={path.endsWith('/locations')} settings={path.endsWith('/settings')} onSignOut={() => { setCustomerSignedIn(false); navigate('/login'); }} />
    );
  } else if (path === '/payment/return') {
    content = <ChapaPaymentReturnPage />;
  } else {
    content = (
      <div className="mx-auto max-w-xl px-5 py-20 sm:py-28">
        <p className="text-sm font-semibold text-[#8C6A2F]">404</p>
        <h1 className="mt-2 text-3xl font-semibold text-[#102A43]">{tCommon('notFound')}</h1>
        <p className="mt-3 text-base leading-7 text-slate-600">{tCommon('notFoundBody')}</p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link className="meraki-button" href="/services">
            {tCommon('browseServices')}
          </Link>
          <Link
            className="inline-flex min-h-11 items-center rounded-md border border-slate-300 bg-white px-4 text-sm font-semibold text-[#102A43] hover:bg-slate-50"
            href="/"
          >
            {tCommon('returnHome')}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <>
      <div id="customer-portal" className="min-h-screen bg-[#FBF9F4] text-[#102A43] transition-colors dark:bg-[#0b1724] dark:text-white">
        {Header}
        <main>{content}</main>
        <footer className="mt-10 border-t border-[#e9e4da] bg-[#FBF9F4] px-5 py-5 text-center text-xs text-slate-500 dark:border-white/10 dark:bg-[#071a30] dark:text-white/60">
          <Link href="/" className="text-[#102A43] underline dark:text-white">
            {tCommon('brand')}
          </Link>
        </footer>
      </div>
      {/* The booking flow has its own chat link: a floating button there covered prices and choices. */}
      <ChatWidget showLauncher={path !== '/booking'} />
      <TelegramContactButton />
      {!welcomeRoute && <FeedbackWidget />}
    </>
  );
}
