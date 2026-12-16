import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { NextIntlClientProvider, hasLocale } from 'next-intl';
import { getMessages, getTranslations, setRequestLocale } from 'next-intl/server';
import { Noto_Sans_Ethiopic } from 'next/font/google';
import { ThemeProvider } from '../../src/contexts/ThemeContext';
import { LocaleDocument } from '../../src/contexts/LocaleDocument';
import { routing } from '../../src/i18n/routing';

const notoSansEthiopic = Noto_Sans_Ethiopic({
  subsets: ['ethiopic'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-noto-sans-ethiopic',
  display: 'swap',
});

/**
 * Without this the page painted light and only turned dark once React had loaded, and a click on the theme
 * button in that moment did nothing. Same preference order as ThemeProvider: cookie, saved choice, system.
 */
const themeScript = `(function(){try{var m=document.cookie.match(/(?:^|; )meraki-theme=(dark|light)/);var s=(m&&m[1])||localStorage.getItem('theme');var d=s?s==='dark':matchMedia('(prefers-color-scheme: dark)').matches;var r=document.documentElement;r.classList.toggle('dark',d);r.style.colorScheme=d?'dark':'light';}catch(e){}})();`;

type Props = {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
};

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  const t = await getTranslations({ locale, namespace: 'meta' });
  return {
    title: {
      default: t('titleDefault'),
      template: '%s | Meraki Services',
    },
    description: t('description'),
    applicationName: 'Meraki Services',
  };
}

export default async function LocaleLayout({ children, params }: Props) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();

  setRequestLocale(locale);
  const messages = await getMessages();

  return (
    <html lang={locale} suppressHydrationWarning>
      <head>
        {/* Applies the saved theme before the first paint (ThemeProvider takes over once React loads). */}
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className={`${notoSansEthiopic.variable} font-sans antialiased`}>
        <NextIntlClientProvider locale={locale} messages={messages}>
          <ThemeProvider>
            <LocaleDocument locale={locale} className={`${notoSansEthiopic.variable} min-h-screen`}>
              {children}
            </LocaleDocument>
          </ThemeProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
