import { ReportsPageView } from "@/src/components/report/pageView";
import {
  buildFilterQuery,
  parseDashboardFilter,
  type DashboardSearchParams,
} from "@/src/lib/dashboard/filter";
import { getServerLanguage } from "@/src/lib/language/server";

export const dynamic = "force-dynamic";

// The Excel reports; each download carries the dashboard filter.
export default async function ReportsPage({
  searchParams,
}: {
  searchParams: DashboardSearchParams;
}) {
  const [language, filter] = await Promise.all([
    getServerLanguage(),
    parseDashboardFilter(searchParams),
  ]);

  return (
    <ReportsPageView
      filterQuery={buildFilterQuery(filter)}
      language={language}
    />
  );
}
