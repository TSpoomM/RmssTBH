import { RiskPageView } from "@/src/components/risk/riskPageView";
import { VendorSummaryService } from "@/src/core/services/summary/vendor.service";
import {
  parseDashboardFilter,
  type DashboardSearchParams,
} from "@/src/lib/dashboardFilter";
import { getServerLanguage } from "@/src/lib/language";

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
