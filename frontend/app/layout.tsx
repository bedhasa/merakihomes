import type { ReactNode } from 'react';
import Script from 'next/script';
import 'leaflet/dist/leaflet.css';
import '../src/index.css';

const themeScript = `(function(){try{var m=document.cookie.match(/(?:^|; )meraki-theme=(dark|light)/);var s=(m&&m[1])||localStorage.getItem('theme');var d=s?s==='dark':matchMedia('(prefers-color-scheme: dark)').matches;var r=document.documentElement;r.classList.toggle('dark',d);r.style.colorScheme=d?'dark':'light';}catch(e){}})();`;

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=Montserrat:wght@400;500;600;700;800&family=Noto+Sans+Ethiopic:wght@400;500;600;700&display=swap" rel="stylesheet" />
        <Script id="meraki-theme-init" strategy="beforeInteractive">{themeScript}</Script>
      </head>
      <body className="font-sans antialiased">{children}</body>
    </html>
  );
}
