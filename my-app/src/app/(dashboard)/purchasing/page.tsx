import { PurchasingPageView } from "@/src/components/pages/purchase/pageView";
import { PurchasingSummaryService } from "@/src/core/services/dashboard/purchasing";
import {
  parseDashboardFilter,
  type DashboardSearchParams,
} from "@/src/lib/dashboard/filter";
import { getServerLanguage } from "@/src/lib/language/server";

export const dynamic = "force-dynamic";

export default async function PurchasingPage({
  searchParams,
}: {
  searchParams: DashboardSearchParams;
}) {
  const language = await getServerLanguage();
  const filter = await parseDashboardFilter(searchParams);
  const service = new PurchasingSummaryService(filter);
  const [
    summaryStats,
    monthlyVolume,
    monthlyVolumeByMaterial,
    volumeByFactory,
    volumeByMaterial,
    sourceAreaVolumes,
    areaNames,
  ] = await Promise.all([
    service.getSummaryStats(),
    service.getMonthlyPurchaseVolume(),
    service.getMonthlyPurchaseVolumeByMaterial(),
    service.getPurchaseVolumeByFactory(),
    service.getVolumeByMaterial(),
    service.getSourceAreaVolumes(),
    service.getAreaNames(),
  ]);

  return (
    <PurchasingPageView
      areaNames={areaNames}
      language={language}
      monthlyVolume={monthlyVolume}
      monthlyVolumeByMaterial={monthlyVolumeByMaterial}
      sourceAreaVolumes={sourceAreaVolumes}
      summaryStats={summaryStats}
      volumeByFactory={volumeByFactory}
      volumeByMaterial={volumeByMaterial}
    />
  );
}
