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

const photo = 'https://images.unsplash.com/photo-1581578731548-c64695cc6952?auto=format&fit=crop&w=1400&q=85';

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
  const tDetail = useTranslations('serviceDetail');
  const tTrust = useTranslations('trustPage');
  const tTeam = useTranslations('teamPage');
  const tBlog = useTranslations('blogPage');
  const tFaq = useTranslations('faqPage');
  const tContact = useTranslations('contact');
  const { formatFromPrice } = useFormatters();

  const [page, setPage] = useState(initialSubPage);
  const [query, setQuery] = useState('');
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
  const services = useMemo(
    () => allServices.filter((s) => `${s.name} ${s.description}`.toLowerCase().includes(query.toLowerCase())),
    [allServices, query],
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
    <div id="public-site" className="min-h-screen bg-[#F8FAFC] text-[#102A43]">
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
              className="relative isolate -mt-20 min-h-[420px] w-full overflow-hidden bg-cover bg-center px-5 pb-12 pt-32 sm:pb-14 lg:min-h-[500px] lg:px-8 lg:pb-16"
              style={{
                backgroundImage: `url('${photo}')`,
                backgroundPosition: 'center',
                backgroundSize: 'cover',
              }}
            >
              <div
                className="absolute inset-0 z-0 bg-gradient-to-r from-white/85 via-white/65 to-white/25 dark:from-[#102A43]/80 dark:via-[#102A43]/60 dark:to-[#102A43]/30"
                aria-hidden="true"
              />
              <div className="relative z-10 mx-auto max-w-7xl">
                <div className="max-w-3xl">
                  <p className="text-xs font-semibold uppercase tracking-[.2em] text-[#8C6A2F] dark:text-[#D4A853]">
                    {tServices('eyebrow')}
                  </p>
                  <h1 className="mt-3 text-3xl font-semibold text-[#102A43] sm:text-4xl dark:text-white">
                    {tServices('title')}
                  </h1>
                  <p className="mt-3 max-w-2xl text-slate-700 dark:text-white/90">{tServices('subtitle')}</p>
                </div>
              </div>
            </section>
            <section className="mx-auto max-w-7xl px-5 py-12 lg:px-8 lg:py-16">
              <label className="mt-7 flex max-w-lg items-center gap-3 rounded-lg border border-slate-300 bg-white px-4">
                <Search size={18} className="text-slate-400" />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={tServices('searchPlaceholder')}
                  className="h-12 w-full bg-transparent text-sm outline-none"
                />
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
                  {serviceGroups.length > 1 && (
                    <nav aria-label={tServices('jumpTo')} className="mt-8 flex flex-wrap items-center gap-2">
                      <span className="text-xs font-semibold uppercase tracking-[.16em] text-slate-500">
                        {tServices('jumpTo')}
                      </span>
                      {serviceGroups.map(({ category }) => (
                        <a
                          key={category.id}
                          href={`#category-${category.id}`}
                          className="inline-flex min-h-10 items-center rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-[#102A43] transition-colors hover:border-[#D4A853] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4A853] sm:text-sm"
                        >
                          {category.name}
                        </a>
                      ))}
                    </nav>
                  )}
                  <div className="mt-9 space-y-12 lg:space-y-16">
                    {serviceGroups.map(({ category, services: groupServices }) => (
                      <section
                        key={category.id}
                        id={`category-${category.id}`}
                        aria-labelledby={`category-${category.id}-title`}
                        className="scroll-mt-28"
                      >
                        <h2
                          id={`category-${category.id}-title`}
                          className="text-2xl font-semibold text-[#102A43] sm:text-3xl"
                        >
                          {category.name}
                        </h2>
                        <div className="mt-5 space-y-6 lg:space-y-8">
                          {groupServices.map((s, index) => (
                            <ServiceCard key={s.id} service={s} index={index} onSelect={onServiceDetails} />
                          ))}
                        </div>
                      </section>
                    ))}
                  </div>
                </>
              )}
              {services.length === 0 && servicesState === 'ready' && (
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
                        <p className="text-xs font-bold uppercase tracking-[.2em] text-[#8C6A2F]">Meraki Homes · {service.name}</p>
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
          <section className="mx-auto max-w-7xl px-5 py-14 lg:px-8 lg:py-20">
            <div className="mx-auto max-w-3xl text-center">
              <p className="text-xs font-semibold uppercase tracking-[.2em] text-[#8C6A2F]">
                {tTrust('eyebrow')}
              </p>
              <h1 className="mt-4 text-3xl font-semibold leading-tight text-[#102A43] sm:text-5xl">
                {tTrust('title')}
              </h1>
              <p className="mx-auto mt-5 max-w-2xl text-base leading-7 text-slate-600">
                {tTrust('subtitle')}
              </p>
            </div>
            <div className="mt-12 grid gap-x-10 gap-y-0 sm:grid-cols-2 lg:mt-16 lg:grid-cols-3">
              {trustCommitments.map(({ titleKey, bodyKey, icon: Icon }, index) => (
                <article key={titleKey} className="border-t border-slate-200 py-7 sm:px-4">
                  <div className="flex items-start gap-4">
                    <div className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[#D4A853]/15 text-[#102A43]">
                      <Icon size={21} strokeWidth={1.8} aria-hidden="true" />
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-[#8C6A2F]">0{index + 1}</p>
                      <h2 className="mt-1 text-lg font-semibold text-[#102A43]">{tTrust(titleKey)}</h2>
                      <p className="mt-2 text-sm leading-6 text-slate-600">{tTrust(bodyKey)}</p>
                    </div>
                  </div>
                </article>
              ))}
            </div>
            <div className="mt-8 rounded-md border border-[#D4A853]/40 bg-[#FBF8F0] px-6 py-8 text-[#102A43] sm:flex sm:items-center sm:justify-between sm:gap-8 sm:px-9 dark:border-white/15 dark:bg-white/5 dark:text-white">
              <div>
                <p className="text-xl font-semibold">{tTrust('ctaTitle')}</p>
                <p className="mt-2 text-sm leading-6 text-slate-700 dark:text-white/75">{tTrust('ctaBody')}</p>
              </div>
              <PrimaryButton className="mt-5 shrink-0 sm:mt-0" onClick={() => onBookService()}>
                {tCommon('bookNow')}
              </PrimaryButton>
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
          <section className="mx-auto max-w-5xl px-5 py-14 lg:px-8">
            <p className="text-xs font-semibold uppercase tracking-[.2em] text-[#102A43]">
              {tContact('eyebrow')}
            </p>
            <h1 className="mt-3 text-3xl font-semibold sm:text-4xl">{tContact('title')}</h1>
            <p className="mt-4 max-w-2xl leading-7 text-slate-600">{tContact('subtitle')}</p>
            <ContactForm />
            <div className="mt-8 flex flex-wrap gap-x-6 gap-y-3 text-sm">
              <a
                className="inline-flex items-center gap-2 font-medium text-[#102A43]"
                href="tel:+251936259142"
              >
                <Phone size={16} aria-hidden="true" />
                +251 936 259 142
              </a>
              <a
                className="inline-flex items-center gap-2 font-medium text-[#102A43]"
                href="tel:+251913394404"
              >
                <Phone size={16} aria-hidden="true" />
                +251 913 394 404
              </a>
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
