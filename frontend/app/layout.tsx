import type { ReactNode } from 'react';
import 'leaflet/dist/leaflet.css';
import '../src/index.css';

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="font-sans antialiased">{children}</body>
    </html>
  );
}
