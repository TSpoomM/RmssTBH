import "@/src/styles/globals.css";
import { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import clsx from "clsx";

import { Providers } from "./providers";

import { siteConfig } from "@/src/config/site";
import { fontSans } from "@/src/config/fonts";
import { AppShell } from "@/src/components/layout/appShell";
import { getDictionary } from "@/src/i18n/dictionary";
import { getServerLanguage } from "@/src/lib/language/server";
import { getAccess } from "@/src/lib/auth/access";
import { nonceHeader } from "@/src/lib/csp";

export async function generateMetadata(): Promise<Metadata> {
  const language = await getServerLanguage();

  return {
    title: {
      default: siteConfig.name,
      template: `%s - ${siteConfig.name}`,
    },
    description: getDictionary(language).site.description,
    icons: {
      icon: "/favicon.ico",
    },
  };
}

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "white" },
    { media: "(prefers-color-scheme: dark)", color: "black" },
  ],
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [language, access] = await Promise.all([
    getServerLanguage(),
    getAccess(),
  ]);
  // This response's nonce (see proxy.ts): the theme's inline script needs it.
  const nonce = (await headers()).get(nonceHeader) ?? undefined;

  return (
    <html suppressHydrationWarning lang={language}>
      <head />
      <body
        className={clsx(
          "min-h-screen text-foreground bg-background font-sans antialiased",
          fontSans.variable,
        )}
      >
        <Providers
          themeProps={{ attribute: "class", defaultTheme: "light", nonce }}
        >
          <AppShell
            initialLanguage={language}
            user={access?.user ?? null}
            userRole={access?.role ?? null}
          >
            {children}
          </AppShell>
        </Providers>
      </body>
    </html>
  );
}
