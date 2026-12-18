import type { Metadata } from 'next';
import { hasLocale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { preload } from 'react-dom';
import CustomerApp from '../../../src/App';
import { routing } from '../../../src/i18n/routing';

type PageProps = {
  params: Promise<{ locale: string; slug?: string[] }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

// This page reads `searchParams` (booking pre-fill such as ?service=&package=), which only exists
// per request. It must therefore render dynamically: with `generateStaticParams` here, Next.js
// prerendered it as static and then failed at runtime ("Page changed from static to dynamic"),
// so every page returned 500 under `next start`. The [locale] layout still validates locales.
export const dynamic = 'force-dynamic';

const metaTitleKeys: Record<
  string,
  | 'aboutTitle'
  | 'servicesTitle'
  | 'teamTitle'
  | 'trustTitle'
  | 'contactTitle'
  | 'faqTitle'
  | 'blogTitle'
  | 'bookingTitle'
  | 'trackTitle'
  | 'loginTitle'
  | 'registerTitle'
  | 'accountTitle'
> = {
  about: 'aboutTitle',
  services: 'servicesTitle',
  team: 'teamTitle',
  trust: 'trustTitle',
  contact: 'contactTitle',
  faq: 'faqTitle',
  blog: 'blogTitle',
  booking: 'bookingTitle',
  'track-booking': 'trackTitle',
  login: 'loginTitle',
  register: 'registerTitle',
  'my-account': 'accountTitle',
};

// Catalogue page titles use the real, localized name from the API. A short timeout keeps a slow or
// unreachable API from delaying the page; a readable version of the slug is the fallback.
type CatalogueRow = { id: string; name: string; category?: { id: string; name: string } };
async function catalogueName(locale: string, kind: 'services' | 'categories', id: string): Promise<string | null> {
  const backend = process.env.API_BASE_URL || `http://127.0.0.1:${process.env.API_PORT || '5000'}`;
  try {
    const path = kind === 'services' ? `/api/services/${encodeURIComponent(id)}` : '/api/services';
    const response = await fetch(new URL(path, backend), {
      headers: { 'X-Locale': locale },
      signal: AbortSignal.timeout(1500),
      cache: 'no-store',
    });
    if (!response.ok) return null;
    const body = (await response.json()) as { service?: CatalogueRow; services?: CatalogueRow[] };
    if (kind === 'services') return body.service?.name || null;
    return body.services?.find((s) => s.category?.id === id)?.category?.name || null;
  } catch {
    return null;
  }
}

export async function generateMetadata({ params }: Pick<PageProps, 'params'>): Promise<Metadata> {
  const { locale, slug = [] } = await params;
  if (!hasLocale(routing.locales, locale)) return {};

  const t = await getTranslations({ locale, namespace: 'meta' });
  const pageKey = slug[0] || 'home';
  const readable = (value: string) => value.replaceAll(/[-_]+/g, ' ').replace(/^./, (c) => c.toUpperCase());
  let title: string;
  if (pageKey === 'home') title = t('homeTitle');
  else if (pageKey === 'services' && slug[1])
    title = t('serviceTitle', { name: (await catalogueName(locale, 'services', slug[1])) || readable(slug[1]) });
  else if (pageKey === 'categories' && slug[1]) {
    const name = (await catalogueName(locale, 'categories', slug[1])) || readable(slug[1]);
    // A category already named "… Service" would otherwise read "Cleaning Service Services".
    title = /services?$|አገልግሎቶ?ች?$|አገልግሎት$/iu.test(name.trim()) ? name : t('categoryTitle', { name });
  }
  else if (metaTitleKeys[pageKey]) title = t(metaTitleKeys[pageKey]);
  // Unknown paths render the not-found view; the layout's title template adds "| Meraki Services".
  else title = (await getTranslations({ locale, namespace: 'common' }))('notFound');

  return {
    title,
    description: t('description'),
  };
}

export default async function CustomerRoute({ params, searchParams }: PageProps) {
  const [{ locale, slug = [] }, query] = await Promise.all([params, searchParams]);
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (Array.isArray(value)) value.forEach((item) => search.append(key, item));
    else if (value !== undefined) search.set(key, value);
  }

  // The hero poster is the home page's LCP image (and the only hero media on small screens).
  // React emits this as <link rel="preload" as="image"> in <head>; other routes don't pay for it.
  if (slug.length === 0) preload('/media/who-we-are-poster.webp', { as: 'image', fetchPriority: 'high' });

  const initialPath = slug.length ? `/${slug.join('/')}` : '/';
  return <CustomerApp initialPath={initialPath} initialQuery={search.toString()} />;
}
