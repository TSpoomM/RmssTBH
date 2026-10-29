import { createContext } from "react";
import type { useRouter, useSearchParams } from "next/navigation";

export type DashboardNavigation = {
  router: ReturnType<typeof useRouter>;
  pathname: string;
  searchParams: ReturnType<typeof useSearchParams>;
};

export const DashboardNavigationContext = createContext<DashboardNavigation | null>(null);
