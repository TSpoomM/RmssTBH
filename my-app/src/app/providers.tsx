// app/provider.tsx
"use client";

import type { ReactNode } from 'react';
import { I18nProvider } from '@heroui/react';

type ClientProvidersProps = {
  lang: string;
  children: ReactNode;
};

export function ClientProviders({ lang, children }: ClientProvidersProps) {
  return (
    <I18nProvider locale={lang}>
      {children}
    </I18nProvider>
  );
}
