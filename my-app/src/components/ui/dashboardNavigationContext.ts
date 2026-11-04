import type { useRouter, useSearchParams } from "next/navigation";

import { createContext } from "react";

export type DashboardNavigation = {
  router: ReturnType<typeof useRouter>;
  pathname: string;
  searchParams: ReturnType<typeof useSearchParams>;
};

export const DashboardNavigationContext =
  createContext<DashboardNavigation | null>(null);
