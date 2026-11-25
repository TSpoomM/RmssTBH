"use client";

import type { LanguageMode } from "@/src/lib/navigation";

import { usePathname } from "next/navigation";

import { Sidebar } from "@/src/components/layout/sidebar";

// Pages that fill the whole screen on their own, without the sidebar.
// Pages without the sidebar: the login, and the slides printed to PDF.
const fullScreenPaths = ["/login", "/slides"];

export function AppShell({
  children,
  initialLanguage,
}: {
  children: React.ReactNode;
  initialLanguage: LanguageMode;
}) {
  const pathname = usePathname();

  if (fullScreenPaths.includes(pathname)) {
    return <>{children}</>;
  }

  return (
    <div className="relative flex min-h-screen flex-col lg:flex-row">
      <Sidebar initialLanguage={initialLanguage} />
      <main className="flex min-w-0 flex-1">
        <div className="mx-auto flex w-full max-w-[88.8889rem] px-4 sm:px-6 lg:px-8">
          {children}
        </div>
      </main>
    </div>
  );
}
