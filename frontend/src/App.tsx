'use client';

import React, { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import { ArrowLeft, LogIn, Moon, Sun, Send } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { getServices, postBooking, BookingRequestPayload, setApiLocale } from '@shared/api';
import { MarketingView } from './website/MarketingView';
import { CustomerAuthPage, CustomerAccountPage } from './booking/CustomerAccountPage';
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

const staffPortalUrl =
  process.env.NEXT_PUBLIC_MANAGEMENT_URL ||
  (process.env.NODE_ENV === 'development' ? 'http://localhost:3004/login' : '');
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
      aria-label="Chat with Meraki Homes on Telegram"
      title="Chat with Meraki Homes on Telegram"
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
  const [servicesState, setServicesState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [bookingSelection, setBookingSelection] = useState(() => {
    const query = new URLSearchParams(initialQuery);
    return { serviceId: query.get('service'), packageId: query.get('package'), categoryId: query.get('category'), requestDetails: query.get('request') };
  });
  const [path, setPath] = useState(() => stripLocalePrefix(initialPath));
  const { isDarkMode, toggleTheme } = useTheme();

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
    const query = new URLSearchParams(initialQuery);
    setBookingSelection({
      serviceId: query.get('service'),
      packageId: query.get('package'),
      categoryId: query.get('category'),
      requestDetails: query.get('request'),
    });
  }, [initialPath, initialQuery]);

  const navigate = (next: string) => {
    const { pathname, search, hash } = splitPathAndSearch(next);
    router.push(`${pathname}${search}${hash}`);
    setPath(pathname);
    const query = new URLSearchParams(search);
    setBookingSelection({
      serviceId: query.get('service'),
      packageId: query.get('package'),
      categoryId: query.get('category'),
      requestDetails: query.get('request'),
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
  const themeLabel = isDarkMode ? tNav('ariaThemeLight') : tNav('ariaThemeDark');

  const Header = nonMarketing ? (
    <header id="app-nav" className="sticky top-0 z-30 border-b border-white/10 bg-[#102A43] text-white">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-3 py-2 sm:gap-3 sm:px-5">
        <button
          onClick={() => navigate('/')}
          aria-label={tNav('home')}
          className="flex min-w-0 items-center gap-1.5 text-left sm:gap-2"
        >
          <ArrowLeft size={16} className="shrink-0" />
          <BrandMark onNavy compact />
          <small className="hidden text-[10px] text-white/65 sm:block">{tNav('customerPortal')}</small>
        </button>
        <nav className="flex shrink-0 items-center gap-0.5 sm:gap-2">
          <Link
            href="/services"
            className="hidden px-3 py-2 text-sm text-white/80 hover:text-white sm:inline"
          >
            {tNav('services')}
          </Link>
          <Link
            href="/track-booking"
            className="hidden px-3 py-2 text-sm text-white/80 hover:text-white sm:inline"
          >
            {tNav('trackRequest')}
          </Link>
          <LanguageSwitcher
            className="[&_button]:text-white [&_button[aria-pressed=true]]:bg-white [&_button[aria-pressed=true]]:text-[#102A43]"
            compact
          />
          <NotificationBell
            audience="customer"
            locale={locale}
            labels={notificationLabels}
            onNavigate={navigate}
          />
          <Link
            href="/login"
            aria-label={tNav('ariaSignIn')}
            className="inline-flex min-h-10 items-center gap-2 rounded-sm px-3 text-sm text-white/80 hover:bg-white/10"
          >
            <LogIn size={16} />
            <span className="hidden sm:inline">{tNav('signIn')}</span>
          </Link>
          <button
            onClick={toggleTheme}
            aria-label={themeLabel}
            className={`rounded-sm p-2 text-white/80 hover:bg-white/10 ${path !== '/booking' ? 'hidden sm:block' : ''}`}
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

  if (marketingPage) {
    return (
      <>
        <MarketingView
          services={services}
          servicesState={servicesState}
          selectedServiceId={serviceRoute ? decodeURIComponent(serviceRoute[1]) : undefined}
          selectedCategoryId={categoryRoute ? decodeURIComponent(categoryRoute[1]) : undefined}
          onServiceDetails={(id) => navigate(`/services/${encodeURIComponent(id)}`)}
          onCategory={(id) => navigate('/categories/' + encodeURIComponent(id))}
          onBookCategory={(id) => navigate('/booking?category=' + encodeURIComponent(id))}
          onBookService={(id, packageId, requestDetails) => {
            const query = new URLSearchParams();
            if (id) query.set('service', id);
            if (packageId) query.set('package', packageId);
            if (requestDetails) query.set('request', requestDetails);
            const search = query.toString();
            navigate(search ? `/booking?${search}` : '/booking');
          }}
          initialSubPage={marketingPage}
          onSubPageChange={(page) => navigate(pathByPage[page] || '/')}
        />
        <TelegramContactButton />
        <ChatWidget />
      </>
    );
  }

  let content: React.ReactNode;
  if (path === '/booking') {
    content = (
      <RequestFlow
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
  } else if (path === '/login' || path === '/register') {
    content = (
      <CustomerAuthPage
        mode={path === '/register' ? 'register' : 'login'}
        onSignedIn={() => navigate('/my-account')}
      />
    );
  } else if (path === '/my-account' || path === '/my-account/bookings' || path === '/my-account/locations') {
    content = (
      <CustomerAccountPage bookings={path.endsWith('/bookings')} locations={path.endsWith('/locations')} onSignOut={() => navigate('/login')} />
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
      <div id="customer-portal" className="min-h-screen bg-[#F7F8FA] text-[#334155]">
        {Header}
        <main>{content}</main>
        <footer className="mt-10 border-t border-slate-200 bg-white px-5 py-5 text-center text-xs text-slate-500">
          {staffPortalUrl ? (
            <>
              <a href={staffPortalUrl} className="text-[#102A43] underline">
                {tNav('staffSignIn')}
              </a>
              <span className="mx-3" aria-hidden="true">
                &middot;
              </span>
            </>
          ) : null}
          <Link href="/" className="text-[#102A43] underline">
            {tCommon('brand')}
          </Link>
        </footer>
      </div>
      {/* The booking flow has its own chat link: a floating button there covered prices and choices. */}
      <ChatWidget showLauncher={path !== '/booking'} />
      <TelegramContactButton />
    </>
  );
}
