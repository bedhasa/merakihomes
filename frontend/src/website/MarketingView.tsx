import React, { useEffect, useMemo, useState } from 'react';
import { CatalogueService } from '@shared/types';
import {
  ArrowRight,
  Search,
  ChevronDown,
  BadgeCheck,
  ShieldCheck,
  KeyRound,
  IdCard,
  Award,
  UserRoundCheck,
  Phone,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import { ContactForm } from './ContactForm';
import { getServiceDetails } from '@shared/api';
import { ServicePackage } from '@shared/types';
import { groupByCategory } from '@shared/utils/catalogue';
import { CategoryPage } from './CategoryPage';
import { ServiceCard } from './ServiceCard';
import { CategoryImage } from './CategoryImage';
import { Navbar } from './home/Navbar';
import { HomePage } from './home/HomePage';
import { Footer } from './home/Footer';
import AboutPage from './AboutPage';
import { useFormatters } from '../i18n/useFormatters';
import { PrimaryButton } from '../components/PrimaryButton';
import { CareersPage } from './CareersPage';
import { PricingPage } from '../pricing/PricingPage';

interface MarketingViewProps {
  services: CatalogueService[];
  servicesState: 'loading' | 'ready' | 'error';
  onBookService: (serviceId?: string, packageId?: string, requestDetails?: string) => void;
  selectedServiceId?: string;
  onServiceDetails?: (serviceId: string) => void;
  selectedCategoryId?: string;
  onCategory?: (categoryId: string) => void;
  /** "Book now" on a category page: the booking form opens on that category. */
  onBookCategory?: (categoryId: string) => void;
  initialSubPage?: string;
  onSubPageChange?: (page: string) => void;
}

const photo = '/images/services-hero.webp';

export const MarketingView: React.FC<MarketingViewProps> = ({
  services: allServices,
  servicesState,
  onBookService,
  selectedServiceId,
  onServiceDetails,
  selectedCategoryId,
  onCategory,
  onBookCategory,
  initialSubPage = 'home',
  onSubPageChange,
}) => {
  const tNav = useTranslations('nav');
  const tCommon = useTranslations('common');
  const tServices = useTranslations('servicesPage');
  const tCategories = useTranslations('categories');
  const tDetail = useTranslations('serviceDetail');
  const tTrust = useTranslations('trustPage');
  const tTeam = useTranslations('teamPage');
  const tBlog = useTranslations('blogPage');
  const tFaq = useTranslations('faqPage');
  const tContact = useTranslations('contact');
  const { formatFromPrice } = useFormatters();

  const [page, setPage] = useState(initialSubPage);
  const [query, setQuery] = useState('');
  const [activeCategoryId, setActiveCategoryId] = useState<string | null>(null);
  const [faqOpen, setFaqOpen] = useState<number | null>(0);
  const [detailPackages, setDetailPackages] = useState<ServicePackage[]>([]);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState('');
  const [packageRetry, setPackageRetry] = useState(0);

  const trustCommitments = [
    { titleKey: 'idTitle' as const, bodyKey: 'idBody' as const, icon: IdCard },
    { titleKey: 'insuranceTitle' as const, bodyKey: 'insuranceBody' as const, icon: ShieldCheck },
    { titleKey: 'accessTitle' as const, bodyKey: 'accessBody' as const, icon: KeyRound },
    { titleKey: 'profileTitle' as const, bodyKey: 'profileBody' as const, icon: UserRoundCheck },
    { titleKey: 'qualityTitle' as const, bodyKey: 'qualityBody' as const, icon: Award },
    { titleKey: 'sameWorkerTitle' as const, bodyKey: 'sameWorkerBody' as const, icon: BadgeCheck },
  ];

  const faqItems = [
    { q: 'q1' as const, a: 'a1' as const },
    { q: 'q2' as const, a: 'a2' as const },
    { q: 'q3' as const, a: 'a3' as const },
    { q: 'q4' as const, a: 'a4' as const },
    { q: 'q5' as const, a: 'a5' as const },
    { q: 'q6' as const, a: 'a6' as const },
  ];

  useEffect(() => setPage(initialSubPage), [initialSubPage]);
  useEffect(() => {
    if (page !== 'service-detail' || !selectedServiceId) return;
    let live = true;
    setDetailLoading(true);
    setDetailError('');
    setDetailPackages([]);
    getServiceDetails(selectedServiceId)
      .then((data) => {
        if (live) setDetailPackages(data.packages);
      })
      .catch((error) => {
        if (live) setDetailError(error instanceof Error ? error.message : 'load-failed');
      })
      .finally(() => {
        if (live) setDetailLoading(false);
      });
    return () => {
      live = false;
    };
  }, [page, selectedServiceId, packageRetry]);

  const changePage = (id: string) => {
    setPage(id);
    onSubPageChange?.(id);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  const matchingServices = useMemo(
    () => allServices.filter((s) => `${s.name} ${s.description}`.toLowerCase().includes(query.toLowerCase())),
    [allServices, query],
  );
  const services = useMemo(
    () => activeCategoryId ? matchingServices.filter((s) => s.category.id === activeCategoryId) : matchingServices,
    [matchingServices, activeCategoryId],
  );
  const serviceGroups = useMemo(() => groupByCategory(services), [services]);
  const allGroups = useMemo(() => groupByCategory(allServices), [allServices]);

  const renderDemoPackageCard = (service: CatalogueService, showPrototypeNote: boolean) => (
    <div className="mt-4 rounded-md border border-[#D4A853]/70 bg-white p-4">
      <p className="text-[11px] font-semibold uppercase tracking-[.16em] text-[#8C6A2F]">
        {tDetail('demoPackage')}
      </p>
      <h3 className="mt-2 text-base font-semibold text-[#102A43]">
        {tDetail('requestSuffix', { name: service.name })}
      </h3>
      <p className="mt-2 text-sm leading-6 text-slate-600">{service.description}</p>
      <p className="mt-3 text-xs leading-5 text-slate-600">{tDetail('fallbackIncluded')}</p>
      <p className="mt-3 border-t border-slate-100 pt-3 text-sm font-semibold text-[#102A43]">
        {service.fromPrice
          ? tDetail('fromPrice', { amount: formatFromPrice(service.fromPrice) ?? '' })
          : tDetail('priceAfterReview')}
      </p>
      {showPrototypeNote && (
        <p className="mt-2 text-xs leading-5 text-slate-500">{tDetail('prototypeNote')}</p>
      )}
      <PrimaryButton onClick={() => onBookService(service.id)} className="mt-4 w-full">
        {tCommon('bookNow')}
      </PrimaryButton>
    </div>
  );

  return (
    <div id="public-site" className="min-h-screen bg-[#FBF9F4] text-[#102A43] transition-colors duration-500 dark:bg-[#0b1724] dark:text-white">
      <Navbar
        currentPage={page}
        onPageChange={changePage}
        onBookNow={() => onBookService()}
        isTransparentTop={page === 'home'}
      />

      <main className={page !== 'home' ? 'pt-24 sm:pt-28' : ''}>
        {page === 'home' && (
          <HomePage
            services={allServices}
            servicesState={servicesState}
            onBookNow={(serviceId) => onBookService(serviceId)}
            onExploreServices={() => changePage('services')}
            onCategory={(id) => onCategory?.(id)}
            onAboutClick={() => changePage('about')}
            onContactClick={() => changePage('contact')}
          />
        )}

        {page === 'services' && (
          <>
            <section
              className="relative isolate -mt-20 min-h-[420px] w-full overflow-hidden bg-cover bg-[68%_center] px-5 pb-14 pt-24 sm:min-h-[460px] sm:pb-16 lg:min-h-[520px] lg:px-8 lg:pb-20"
              style={{
                backgroundImage: `url('${photo}')`,
                backgroundPosition: '68% 35%',
                backgroundSize: 'cover',
              }}
            >
              <div
                className="absolute inset-0 z-0 bg-gradient-to-b from-[#FBF9F4]/80 via-[#FBF9F4]/62 to-[#FBF9F4]/10 sm:bg-gradient-to-r sm:from-[#FBF9F4]/72 sm:via-[#FBF9F4]/48 sm:to-[#FBF9F4]/05 dark:from-[#0b1724]/82 dark:via-[#0b1724]/64 dark:to-[#0b1724]/20 sm:dark:from-[#0b1724]/78 sm:dark:via-[#0b1724]/52 sm:dark:to-[#0b1724]/10"
                aria-hidden="true"
              />
              <div className="relative z-10 mx-auto flex min-h-[280px] max-w-7xl items-center sm:min-h-[300px]">
                <div className="max-w-2xl pb-3 sm:pb-4">
                  <p className="inline-flex items-center gap-3 text-xs font-bold uppercase tracking-[.22em] text-[#102A43] dark:text-[#f0d594]">
                    <span aria-hidden="true" className="h-[3px] w-12 rounded-full bg-[#D4A853]" />
                    {tServices('eyebrow')}
                  </p>
                  <h1 className="mt-5 max-w-[13ch] text-[clamp(2.8rem,6.7vw,6rem)] font-bold leading-[.99] tracking-[-.055em] text-[#102A43] dark:text-white">
                    {tServices('title')}
                  </h1>
                  <p className="mt-5 max-w-xl text-base leading-7 text-slate-700 dark:text-slate-200 sm:text-lg sm:leading-8">
                    {tServices('subtitle')}
                  </p>
                </div>
              </div>
            </section>
            <section className="mx-auto max-w-7xl px-5 pb-12 pt-6 lg:px-8 lg:pb-16 lg:pt-8">
              <label className="mb-7 flex h-14 w-full max-w-xl items-center gap-3 rounded-full border border-slate-200 bg-white p-1.5 pl-5 shadow-sm transition focus-within:border-[#D4A853] focus-within:ring-2 focus-within:ring-[#D4A853]/35 dark:border-slate-700 dark:bg-[#14283b]">
                <Search size={20} className="shrink-0 text-[#102A43] dark:text-slate-300" aria-hidden="true" />
                <input
                  id="service-search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={tServices('searchPlaceholder')}
                  aria-label={tServices('searchPlaceholder')}
                  className="h-full min-w-0 flex-1 bg-transparent text-sm text-[#102A43] outline-none placeholder:text-slate-400 dark:text-white dark:placeholder:text-slate-400 sm:text-base"
                />
                <span aria-hidden="true" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#E9BD68] text-[#102A43]">
                  <ArrowRight size={20} />
                </span>
              </label>
              {servicesState === 'loading' ? (
                <p role="status" className="mt-8 text-sm">
                  {tServices('loading')}
                </p>
              ) : servicesState === 'error' ? (
                <p role="alert" className="mt-8 text-sm text-red-700">
                  {tServices('loadError')}
                </p>
              ) : (
                <>
                  {allGroups.length > 1 && (
                    <div role="group" aria-label={tCategories('eyebrow')} className="mb-8 flex flex-wrap gap-2">
                      <button
                        type="button"
                        aria-pressed={activeCategoryId === null}
                        onClick={() => setActiveCategoryId(null)}
                        className={`inline-flex min-h-10 items-center rounded-full border px-4 py-2 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4A853] sm:text-sm ${activeCategoryId === null ? 'border-[#102A43] bg-[#102A43] text-white dark:border-[#D4A853] dark:bg-[#D4A853] dark:text-[#102A43]' : 'border-slate-200 bg-white text-[#102A43] hover:border-[#D4A853] dark:border-slate-700 dark:bg-[#14283b] dark:text-slate-200'}`}
                      >
                        {tDetail('allServices')}
                      </button>
                      {allGroups.map(({ category }) => (
                        <button
                          key={category.id}
                          type="button"
                          aria-pressed={activeCategoryId === category.id}
                          onClick={() => setActiveCategoryId(category.id)}
                          className={`inline-flex min-h-10 items-center rounded-full border px-4 py-2 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4A853] sm:text-sm ${activeCategoryId === category.id ? 'border-[#102A43] bg-[#102A43] text-white dark:border-[#D4A853] dark:bg-[#D4A853] dark:text-[#102A43]' : 'border-slate-200 bg-white text-[#102A43] hover:border-[#D4A853] dark:border-slate-700 dark:bg-[#14283b] dark:text-slate-200'}`}
                        >
                          {category.name}
                        </button>
                      ))}
                    </div>
                  )}
                  <div className="mt-8 space-y-10 lg:space-y-14">
                    {serviceGroups.map(({ category, services: groupServices }) => (
                      <section
                        key={category.id}
                        id={`category-${category.id}`}
                        aria-labelledby={`category-${category.id}-title`}
                        className="scroll-mt-28"
                      >
                        <div className="flex flex-col gap-4 rounded-2xl border border-[#e9e4da] bg-white/85 p-5 shadow-sm dark:border-slate-700 dark:bg-[#14283b]/90 sm:flex-row sm:items-center sm:justify-between sm:p-6">
                          <div className="min-w-0">
                            <h2 id={`category-${category.id}-title`} className="text-xl font-bold tracking-tight text-[#102A43] dark:text-white sm:text-2xl">
                              {category.name}
                            </h2>
                            <p className="mt-1.5 max-w-3xl text-sm leading-6 text-slate-600 dark:text-slate-300">
                              {category.description}
                            </p>
                          </div>
                          <span className="inline-flex w-fit shrink-0 items-center rounded-full bg-[#FBF0DD] px-3.5 py-2 text-xs font-bold text-[#76571F] dark:bg-white/10 dark:text-[#e9c477]">
                            {tCategories('serviceCount', { count: groupServices.length })}
                          </span>
                        </div>
                        <div className="mt-5 grid items-stretch gap-5 sm:grid-cols-2 xl:grid-cols-3">
                          {groupServices.map((s) => (
                            <ServiceCard key={s.id} service={s} onSelect={onServiceDetails} />
                          ))}
                        </div>
                      </section>
                    ))}
                  </div>
                </>
              )}
              {serviceGroups.length === 0 && servicesState === 'ready' && (
                <p className="py-12 text-center text-slate-500">
                  {tServices(allServices.length === 0 ? 'emptyCatalogue' : 'emptySearch')}
                </p>
              )}
            </section>
          </>
        )}

        {page === 'category-detail' && (
          <CategoryPage
            services={allServices}
            servicesState={servicesState}
            categoryId={selectedCategoryId}
            onServiceDetails={onServiceDetails}
            onBackToAll={() => changePage('services')}
            onBook={(categoryId) => (onBookCategory ? onBookCategory(categoryId) : onBookService())}
          />
        )}

        {page === 'service-detail' &&
          (() => {
            const service = allServices.find((s) => s.id === selectedServiceId);
            if (!service) {
              return (
                <section className="mx-auto max-w-3xl px-5 py-16">
                  <p className="text-xs font-semibold uppercase tracking-[.2em] text-[#8C6A2F]">
                    {tDetail('eyebrow')}
                  </p>
                  <h1 className="mt-3 text-2xl font-semibold text-[#102A43]">{tDetail('notFoundTitle')}</h1>
                  <p className="mt-3 text-sm text-slate-600">{tDetail('notFoundBody')}</p>
                  <button onClick={() => changePage('services')} className="meraki-button mt-6">
                    {tDetail('allServices')}
                  </button>
                </section>
              );
            }
            return (
              <>
                <button
                  type="button"
                  onClick={() => changePage('services')}
                  aria-label={tDetail('backAria')}
                  title={tDetail('backAria')}
                  className="fixed left-5 top-[104px] z-40 inline-flex h-11 w-11 items-center justify-center rounded-md border border-slate-200 bg-white/95 text-[#102A43] shadow-md backdrop-blur transition-colors hover:border-[#D4A853] hover:bg-[#FBF8F0] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4A853] sm:left-8"
                >
                  <ArrowRight size={18} className="rotate-180" aria-hidden="true" />
                </button>
                <section className="mx-auto max-w-7xl px-5 py-8 lg:px-8">
                  <nav aria-label={tDetail('breadcrumb')} className="mb-6 text-sm text-slate-500">
                    <button onClick={() => changePage('home')} className="hover:text-[#102A43]">
                      {tNav('home')}
                    </button>
                    <span className="mx-2">/</span>
                    <button onClick={() => changePage('services')} className="hover:text-[#102A43]">
                      {tNav('services')}
                    </button>
                    <span className="mx-2">/</span>
                    <span className="text-[#102A43]">{service.name}</span>
                  </nav>
                  <div className="grid gap-8 lg:grid-cols-[1.05fr_.95fr] lg:items-center">
                    <CategoryImage
                      src={service.image}
                      alt={service.name}
                      className="h-64 w-full rounded-md object-cover sm:h-[400px]"
                    />
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-[.18em] text-[#8C6A2F]">
                        {tDetail('brandEyebrow')}
                      </p>
                      <h1 className="mt-3 text-3xl font-semibold leading-tight text-[#102A43] sm:text-4xl">
                        {service.name}
                      </h1>
                      <p className="mt-4 text-base leading-7 text-slate-600">{service.description}</p>
                      <p className="mt-4 text-sm font-semibold text-[#102A43]">
                        {detailPackages.length
                          ? tDetail('selectPackage')
                          : service.fromPrice
                            ? tDetail('fromPrice', { amount: formatFromPrice(service.fromPrice) ?? '' })
                            : tDetail('priceAfterReview')}
                        <span className="mt-1 block font-normal text-slate-600">
                          {detailPackages.length === 0
                            ? tDetail('afterReviewNote')
                            : tDetail('packageReviewNote')}
                        </span>
                      </p>
                      <p className="mt-2 text-sm text-slate-500">
                        {service.durationMinutes
                          ? tDetail('typicalDuration', { count: service.durationMinutes })
                          : tDetail('durationReview')}
                      </p>
                    </div>
                  </div>
                </section>
                <section className="border-y border-slate-200 bg-white">
                  <div className="mx-auto max-w-7xl px-5 py-10 lg:px-8">
                    <div className="mx-auto max-w-6xl">
                      <div className="mx-auto max-w-2xl text-center">
                        <p className="text-xs font-bold uppercase tracking-[.2em] text-[#8C6A2F]">Meraki Services · {service.name}</p>
                        <h2 className="mt-2 text-2xl font-bold text-[#102A43] sm:text-3xl">
                          {detailPackages.length ? tDetail('availablePackages') : tDetail('pricing')}
                        </h2>
                        <p className="mt-3 text-sm leading-6 text-slate-600">
                          Choose the service option that suits your home. We’ll review the details and confirm the final quote with you.
                        </p>
                      </div>
                      {detailLoading ? (
                        <p role="status" className="mt-8 text-center text-sm text-slate-600">
                          {tDetail('checkingPackages')}
                        </p>
                      ) : detailError ? (
                        <div className="mx-auto mt-8 max-w-2xl rounded-xl border border-amber-200 bg-amber-50 p-5">
                          <p role="alert" className="text-sm text-amber-900">{tDetail('packagesError')}</p>
                          <button
                            onClick={() => setPackageRetry((value) => value + 1)}
                            className="mt-3 min-h-11 text-sm font-semibold text-[#102A43] underline underline-offset-4"
                          >
                            {tDetail('retryPackages')}
                          </button>
                          {renderDemoPackageCard(service, false)}
                        </div>
                      ) : detailPackages.length === 0 ? (
                        <div className="mx-auto mt-8 max-w-2xl">{renderDemoPackageCard(service, true)}</div>
                      ) : (
                        <div className={`mt-14 grid items-stretch gap-6 ${detailPackages.length === 1 ? 'mx-auto max-w-md' : detailPackages.length === 2 ? 'md:grid-cols-2' : 'md:grid-cols-2 lg:grid-cols-3'}`}>
                          {detailPackages.map((pack, index) => {
                            const features = pack.features || [];
                            const popular = features.some((feature) => /most booked|most popular|recommended/i.test(feature)) ||
                              (detailPackages.length === 3 && index === 1);
                            const recurring = /month|subscription|\b\d+\s*[x×]\s*(?:\/|per)\s*week/i.test(`${pack.name} ${pack.description}`);
                            const frequency = `${pack.name} ${pack.description}`.match(/\b\d+\s*[x×]\s*(?:\/|per)\s*week\b/i)?.[0];
                            const price = new Intl.NumberFormat(undefined, { maximumFractionDigits: 0 }).format(pack.basePrice);
                            return (
                              <article
                                key={pack.id}
                                style={{ order: pack.displayOrder ?? 0 }}
                                className={`relative mt-3 flex min-h-[520px] flex-col rounded-[1.6rem] border p-6 pt-10 shadow-[0_18px_45px_rgba(16,42,67,.08)] sm:p-7 sm:pt-11 ${popular ? 'border-[#D4A853]/80 bg-[#102A43] text-white shadow-[0_0_34px_rgba(212,168,83,.35),0_18px_45px_rgba(16,42,67,.18)] ring-1 ring-[#D4A853]/50 lg:-my-3 lg:py-12' : 'border-slate-200 bg-white text-[#102A43]'}`}
                              >
                                <div className={`absolute -top-7 right-6 grid h-[92px] w-[92px] place-content-center rounded-full border-[5px] border-white bg-[#D4A853] text-center text-[#102A43] shadow-lg ${popular ? 'bg-[#102A43] text-white' : ''}`}>
                                  <span className="text-[10px] font-extrabold uppercase tracking-wide">From</span>
                                  <strong className="max-w-[78px] text-sm leading-tight">{price}</strong>
                                  <span className="text-[10px]">{recurring ? 'Birr/mo' : pack.currency === 'ETB' ? 'Birr' : pack.currency}</span>
                                </div>
                                {popular ? <span className="absolute -top-3 left-5 rounded-full border-2 border-white bg-[#D4A853] px-4 py-1 text-[10px] font-extrabold uppercase tracking-wide text-[#102A43] shadow-[0_0_18px_rgba(212,168,83,.85)]">★ Most booked</span> : null}
                                <div className={`rounded-full px-4 py-2 text-xs font-bold uppercase tracking-[.12em] ${popular ? 'bg-white/15 text-white' : 'bg-[#F4E9D2] text-[#8C6A2F]'}`}>
                                  {frequency || (recurring ? 'Monthly plan' : 'One-time')}
                                </div>
                                <h3 className="mt-5 text-2xl font-extrabold leading-tight">{pack.name}</h3>
                                {pack.description ? <p className={`mt-3 text-sm leading-6 ${popular ? 'text-white/75' : 'text-slate-600'}`}>{pack.description}</p> : null}
                                {pack.durationMinutes ? <p className={`mt-2 text-xs ${popular ? 'text-white/60' : 'text-slate-500'}`}>{tServices('minutes', { count: pack.durationMinutes })}</p> : null}
                                <ul className="mt-6 flex-1 space-y-3">
                                  {(features.length ? features : [pack.description || service.name]).map((feature, featureIndex) => (
                                    <li key={`${featureIndex}-${feature}`} className={`flex gap-2.5 text-sm leading-5 ${popular ? 'text-white/90' : 'text-slate-700'}`}>
                                      <span className={`grid h-5 w-5 shrink-0 place-items-center rounded-full ${popular ? 'bg-white/20 text-white' : 'bg-[#D4A853]/20 text-[#8C6A2F]'}`}><span aria-hidden="true">✓</span></span>
                                      <span>{feature}</span>
                                    </li>
                                  ))}
                                </ul>
                                <div className={`mt-6 rounded-xl border p-3.5 text-xs leading-5 ${popular ? 'border-white/30 bg-white/10 text-white/90' : 'border-[#D4A853]/60 bg-[#F4E9D2]/35 text-[#8C6A2F]'}`}>
                                  <span className="font-bold">ⓘ </span>This is a starting price. Your final quote may vary based on your request.
                                </div>
                                <PrimaryButton onClick={() => onBookService(service.id, pack.id)} className="mt-4 min-h-14 w-full justify-center rounded-xl font-extrabold">
                                  Select this package
                                </PrimaryButton>
                              </article>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                </section>
                <section className="mx-auto max-w-7xl px-5 py-8 lg:px-8">
                  <button
                    onClick={() => changePage('services')}
                    className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-[#102A43] underline"
                  >
                    <ArrowRight size={16} className="rotate-180" />
                    {tDetail('allServices')}
                  </button>
                </section>
              </>
            );
          })()}

        {page === 'trust' && (
          <section className="bg-[#FBF9F4] px-5 py-12 text-[#102A43] transition-colors duration-500 dark:bg-[#0b1724] dark:text-white sm:py-16 lg:px-8 lg:py-20">
            <div className="mx-auto max-w-7xl">
              <div className="relative isolate overflow-hidden rounded-[2rem] bg-[#102A43] px-6 py-9 text-white shadow-xl shadow-[#102A43]/15 sm:px-10 sm:py-12 lg:px-14">
                <div aria-hidden="true" className="pointer-events-none absolute -right-20 -top-32 -z-10 h-80 w-80 rounded-full border-[2.5rem] border-[#D4A853]/15" />
                <div className="grid items-center gap-7 md:grid-cols-[1fr_auto] md:gap-12">
                  <div className="max-w-3xl">
                    <p className="inline-flex items-center gap-3 text-xs font-bold uppercase tracking-[.2em] text-[#edca7d]">
                      <span aria-hidden="true" className="h-[3px] w-10 rounded-full bg-[#D4A853]" />
                      {tTrust('eyebrow')}
                    </p>
                    <h1 className="mt-4 text-3xl font-bold leading-tight tracking-tight sm:text-4xl lg:text-5xl">
                      {tTrust('title')}
                    </h1>
                    <p className="mt-4 max-w-2xl text-base leading-7 text-white/75 sm:text-lg sm:leading-8">
                      {tTrust('subtitle')}
                    </p>
                  </div>
                  <div aria-hidden="true" className="hidden h-28 w-28 place-items-center rounded-[2rem] border border-white/15 bg-white/10 text-[#edca7d] shadow-inner md:grid">
                    <ShieldCheck size={54} strokeWidth={1.5} />
                  </div>
                </div>
              </div>
              <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:mt-10 lg:grid-cols-3">
              {trustCommitments.map(({ titleKey, bodyKey, icon: Icon }, index) => (
                <article key={titleKey} className="group h-full rounded-[1.5rem] border border-[#e9e4da] bg-white p-6 shadow-[0_12px_32px_rgba(16,42,67,.06)] transition duration-300 hover:-translate-y-1 hover:border-[#D4A853]/60 hover:shadow-lg dark:border-slate-700 dark:bg-[#14283b] sm:p-7 motion-reduce:transform-none motion-reduce:transition-none">
                  <div className="flex h-full flex-col">
                    <div className="flex items-center justify-between gap-3">
                      <div className="grid h-12 w-12 place-items-center rounded-2xl bg-[#D4A853]/15 text-[#76571F] transition-colors group-hover:bg-[#D4A853]/25 dark:text-[#edca7d]">
                        <Icon size={23} strokeWidth={1.8} aria-hidden="true" />
                      </div>
                      <span className="text-xs font-bold tracking-[.16em] text-[#9b7a3a] dark:text-[#edca7d]">0{index + 1}</span>
                    </div>
                    <h2 className="mt-5 text-xl font-bold leading-snug text-[#102A43] dark:text-white">{tTrust(titleKey)}</h2>
                    <p className="mt-3 flex-1 text-sm leading-6 text-slate-600 dark:text-slate-300">{tTrust(bodyKey)}</p>
                  </div>
                </article>
              ))}
              </div>
              <div className="mt-8 rounded-[1.5rem] border border-[#D4A853]/35 bg-[#fff8e8] px-6 py-7 text-[#102A43] dark:border-white/15 dark:bg-white/5 dark:text-white sm:flex sm:items-center sm:justify-between sm:gap-8 sm:px-9">
                <div className="max-w-2xl">
                  <p className="text-xl font-bold">{tTrust('ctaTitle')}</p>
                  <p className="mt-2 text-sm leading-6 text-slate-700 dark:text-white/75">{tTrust('ctaBody')}</p>
                </div>
                <PrimaryButton className="mt-5 shrink-0 sm:mt-0" onClick={() => onBookService()}>
                  {tCommon('bookNow')}
                </PrimaryButton>
              </div>
            </div>
          </section>
        )}

        {page === 'about' && <AboutPage />}

        {page === 'careers' && <CareersPage />}

        {page === 'team' && (
          <section className="mx-auto max-w-7xl px-5 py-14 lg:px-8">
            <p className="text-xs font-semibold uppercase tracking-[.2em] text-[#102A43]">
              {tTeam('eyebrow')}
            </p>
            <h1 className="mt-3 text-3xl font-semibold sm:text-4xl">{tTeam('title')}</h1>
            <p className="mt-4 max-w-2xl leading-7 text-slate-600">{tTeam('body')}</p>
            <div className="mt-8 rounded-lg border border-slate-200 bg-white p-6">
              <h2 className="font-semibold">{tTeam('hireTitle')}</h2>
              <p className="mt-2 text-sm text-slate-600">{tTeam('hireBody')}</p>
              <button
                className="mt-4 text-sm font-semibold text-[#102A43]"
                onClick={() => changePage('contact')}
              >
                {tTeam('getInTouch')} <ArrowRight size={14} className="ml-1 inline" />
              </button>
            </div>
          </section>
        )}

        {page === 'blog' && (
          <section className="mx-auto max-w-7xl px-5 py-14 lg:px-8">
            <p className="text-xs font-semibold uppercase tracking-[.2em] text-[#102A43]">
              {tBlog('eyebrow')}
            </p>
            <h1 className="mt-3 text-3xl font-semibold sm:text-4xl">{tBlog('title')}</h1>
            <p className="mt-4 max-w-2xl leading-7 text-slate-600">{tBlog('subtitle')}</p>
            <article className="mt-8 max-w-2xl overflow-hidden rounded-lg border border-slate-200 bg-white">
              <img src={photo} alt={tBlog('imageAlt')} className="h-60 w-full object-cover" />
              <div className="p-6">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#102A43]">
                  {tBlog('articleEyebrow')}
                </p>
                <h2 className="mt-2 text-xl font-semibold">{tBlog('articleTitle')}</h2>
                <p className="mt-3 text-sm leading-6 text-slate-600">{tBlog('articleBody')}</p>
              </div>
            </article>
          </section>
        )}

        {page === 'faq' && (
          <section className="mx-auto max-w-3xl px-5 py-14">
            <p className="text-xs font-semibold uppercase tracking-[.2em] text-[#102A43]">
              {tFaq('eyebrow')}
            </p>
            <h1 className="mt-3 text-3xl font-semibold sm:text-4xl">{tFaq('title')}</h1>
            <div className="mt-8 divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white px-5">
              {faqItems.map((item, i) => (
                <div key={item.q}>
                  <button
                    className="flex min-h-14 w-full items-center justify-between gap-4 text-left font-medium"
                    aria-expanded={faqOpen === i}
                    onClick={() => setFaqOpen(faqOpen === i ? null : i)}
                  >
                    {tFaq(item.q)}
                    <ChevronDown
                      size={18}
                      className={`shrink-0 transition ${faqOpen === i ? 'rotate-180' : ''}`}
                    />
                  </button>
                  {faqOpen === i && (
                    <p className="max-w-2xl pb-5 text-sm leading-6 text-slate-600">{tFaq(item.a)}</p>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}

        {page === 'contact' && (
          <section className="bg-[#FBF9F4] px-5 py-12 text-[#102A43] transition-colors duration-500 dark:bg-[#0b1724] dark:text-white sm:py-16 lg:px-8 lg:py-20">
            <div className="mx-auto max-w-7xl">
              <div className="relative isolate overflow-hidden rounded-[2rem] bg-[#102A43] px-6 py-9 text-white shadow-xl shadow-[#102A43]/15 sm:px-10 sm:py-11 lg:px-14">
                <div aria-hidden="true" className="pointer-events-none absolute -right-20 -top-32 -z-10 h-80 w-80 rounded-full border-[2.5rem] border-[#D4A853]/15" />
                <p className="inline-flex items-center gap-3 text-xs font-bold uppercase tracking-[.2em] text-[#edca7d]">
                  <span aria-hidden="true" className="h-[3px] w-10 rounded-full bg-[#D4A853]" />
                  {tContact('eyebrow')}
                </p>
                <h1 className="mt-4 max-w-3xl text-3xl font-bold leading-tight tracking-tight sm:text-4xl lg:text-5xl">{tContact('title')}</h1>
                <p className="mt-4 max-w-2xl text-base leading-7 text-white/75 sm:text-lg sm:leading-8">{tContact('subtitle')}</p>
              </div>
              <div className="mt-7 grid items-start gap-6 lg:grid-cols-[.72fr_1.28fr] lg:gap-8">
                <aside className="rounded-[1.75rem] border border-[#e9e4da] bg-white p-6 shadow-sm dark:border-slate-700 dark:bg-[#14283b] sm:p-8">
                  <div aria-hidden="true" className="grid h-12 w-12 place-items-center rounded-2xl bg-[#D4A853]/15 text-[#76571F] dark:text-[#edca7d]"><Phone size={22} /></div>
                  <div className="mt-5 grid gap-3">
                    <a className="group flex min-h-16 items-center gap-3 rounded-2xl border border-slate-100 bg-[#FBF9F4] px-4 text-sm font-semibold text-[#102A43] transition hover:border-[#D4A853]/60 dark:border-slate-700 dark:bg-[#0b1724] dark:text-white" href="tel:+251936259142">
                      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#D4A853]/15 text-[#76571F] dark:text-[#edca7d]"><Phone size={17} aria-hidden="true" /></span>
                      +251 936 259 142
                    </a>
                    <a className="group flex min-h-16 items-center gap-3 rounded-2xl border border-slate-100 bg-[#FBF9F4] px-4 text-sm font-semibold text-[#102A43] transition hover:border-[#D4A853]/60 dark:border-slate-700 dark:bg-[#0b1724] dark:text-white" href="tel:+251913394404">
                      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#D4A853]/15 text-[#76571F] dark:text-[#edca7d]"><Phone size={17} aria-hidden="true" /></span>
                      +251 913 394 404
                    </a>
                  </div>
                </aside>
                <ContactForm />
              </div>
            </div>
          </section>
        )}

        {page === 'pricing' && (
          <PricingPage onBookService={(serviceId, requestDetails) => onBookService(serviceId, undefined, requestDetails)} />
        )}
      </main>

      <Footer
        onPageChange={changePage}
        onBookNow={() => onBookService()}
        categories={allGroups.map((group) => group.category)}
        onCategorySelect={(categoryId) => {
          if (onCategory) onCategory(categoryId);
          else changePage('services');
        }}
      />
    </div>
  );
};
