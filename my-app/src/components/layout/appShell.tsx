"use client";

import type { LanguageMode } from "@/src/lib/navigation";
import type { SessionUser } from "@/src/lib/auth/token";
import type { Role } from "@/src/lib/auth/roles";

import { usePathname } from "next/navigation";

import { ActivityTracker } from "@/src/components/layout/activityTracker";
import { Sidebar } from "@/src/components/layout/sidebar";

// Pages that fill the whole screen on their own, without the sidebar.
// Pages without the sidebar: the login, and the slides printed to PDF.
const fullScreenPaths = ["/login", "/slides"];

export function AppShell({
  children,
  initialLanguage,
  userRole,
  user,
}: {
  children: React.ReactNode;
  initialLanguage: LanguageMode;
  /** The signed-in user's role: the menu shows only what it may open. */
  userRole: Role | null;
  /** Who is signed in; null on the login page. */
  user: SessionUser | null;
}) {
  const pathname = usePathname();

  // What the signed-in user opens and clicks goes to the activity log.
  const tracker = user ? <ActivityTracker /> : null;

  if (fullScreenPaths.includes(pathname)) {
    return (
      <>
        {tracker}
        {children}
      </>
    );
  }

  return (
    <div className="relative flex min-h-screen flex-col lg:flex-row">
      {tracker}
      <Sidebar
        initialLanguage={initialLanguage}
        user={user}
        userRole={userRole}
      />
      <main className="flex min-w-0 flex-1">
        <div className="mx-auto flex w-full max-w-[88.8889rem] px-4 sm:px-6 lg:px-8">
          {children}
        </div>
      </main>
    </div>
  );
}
