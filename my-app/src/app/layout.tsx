// app/layout.tsx
import type { ReactNode } from 'react';
import { headers } from 'next/headers';
import { isRTL } from '@heroui/react';
import { ClientProviders } from './providers';
import { application } from '@/src/core/application';

type RootLayoutProps = {
  children: ReactNode;
};

export default async function RootLayout({ children }: RootLayoutProps) {
  // Get the user's preferred language from the Accept-Language header.
  // You could also get this from a database, URL param, etc.
  const acceptLanguage = (await headers()).get('accept-language');
  const lang = application.languageService.detectFromAcceptLanguageHeader(acceptLanguage);

  return (
    <html lang={lang} dir={isRTL(lang) ? 'rtl' : 'ltr'}>
      <body>
        <ClientProviders lang={lang}>
          {children}
        </ClientProviders>
      </body>
    </html>
  );
}
