'use client';

import { useEffect, type ReactNode } from 'react';

export function LocaleDocument({
  locale,
  className,
  children,
}: {
  locale: string;
  className: string;
  children: ReactNode;
}) {
  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  return <div className={className}>{children}</div>;
}
