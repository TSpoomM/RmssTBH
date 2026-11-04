import { PurchasingPageView } from "@/src/components/purchase/purchasingPageView";
import { PurchasingSummaryService } from "@/src/core/services/summary/purchasing.service";
import {
  parseDashboardFilter,
  type DashboardSearchParams,
} from "@/src/lib/dashboardFilter";
import { parseAreaMode } from "@/src/lib/dashboardMode";
import { getServerLanguage } from "@/src/lib/language";

export const dynamic = "force-dynamic";

export default async function PurchasingPage({
  searchParams,
}: {
  searchParams: DashboardSearchParams;
}) {
  const language = await getServerLanguage();
  const params = await searchParams;
  const mode = parseAreaMode(params.mode);
  const filter = await parseDashboardFilter(searchParams);
  const service = new PurchasingSummaryService(filter);
  const [
    summaryStats,
    monthlyVolume,
    monthlyVolumeByMaterial,
    volumeByFactory,
    volumeByMaterial,
    materialVolumeByProvince,
    materialVolumeByDistrict,
    materialVolumeBySubdistrict,
  ] = await Promise.all([
    service.getSummaryStats(),
    service.getMonthlyPurchaseVolume(),
    service.getMonthlyPurchaseVolumeByMaterial(),
    service.getPurchaseVolumeByFactory(),
    service.getVolumeByMaterial(),
    mode === "province"
      ? service.getMaterialVolumeByProvinceAndFactory()
      : Promise.resolve([]),
    mode === "district"
      ? service.getMaterialVolumeByAreaAndFactory("district")
      : Promise.resolve([]),
    mode === "subdistrict"
      ? service.getMaterialVolumeByAreaAndFactory("subdistrict")
      : Promise.resolve([]),
  ]);

  return (
    <PurchasingPageView
      language={language}
      materialVolumeByDistrict={materialVolumeByDistrict}
      materialVolumeByProvince={materialVolumeByProvince}
      materialVolumeBySubdistrict={materialVolumeBySubdistrict}
      mode={mode}
      monthlyVolume={monthlyVolume}
      monthlyVolumeByMaterial={monthlyVolumeByMaterial}
      params={params}
      summaryStats={summaryStats}
      volumeByFactory={volumeByFactory}
      volumeByMaterial={volumeByMaterial}
    />
  );
}
