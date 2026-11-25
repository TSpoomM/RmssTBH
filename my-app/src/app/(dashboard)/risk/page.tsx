import { RiskPageView } from "@/src/components/pages/risk/pageView";
import { VendorSummaryService } from "@/src/core/services/dashboard/vendors";
import {
  parseDashboardFilter,
  type DashboardSearchParams,
} from "@/src/lib/dashboard/filter";
import { getServerLanguage } from "@/src/lib/language/server";

export const dynamic = "force-dynamic";

export default async function RiskPage({
  searchParams,
}: {
  searchParams: DashboardSearchParams;
}) {
  const language = await getServerLanguage();
  const filter = await parseDashboardFilter(searchParams);
  const service = new VendorSummaryService(filter);
  const [monthlyShare, vendorDependencyRisk] = await Promise.all([
    service.getMonthlyVendorDependency(),
    service.getVendorDependencyRisk(),
  ]);

  return (
    <RiskPageView
      language={language}
      monthlyShare={monthlyShare}
      vendorDependencyRisk={vendorDependencyRisk}
    />
  );
}
