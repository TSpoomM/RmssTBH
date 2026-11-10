import { TopVendorsPageView } from "@/src/components/topRank/topVendorsPageView";
import { ShareDrilldownService } from "@/src/core/services/summary/shareDrilldown.service";
import { PurchasingSummaryService } from "@/src/core/services/summary/purchasing.service";
import { VendorSummaryService } from "@/src/core/services/summary/vendor.service";
import {
  parseDashboardFilter,
  type DashboardSearchParams,
} from "@/src/lib/dashboardFilter";
import { parseRankingMode } from "@/src/lib/dashboardMode";
import { getServerLanguage } from "@/src/lib/language";
import { parseTopRank } from "@/src/lib/topRank";

export const dynamic = "force-dynamic";

export default async function TopVendorsPage({
  searchParams,
}: {
  searchParams: DashboardSearchParams;
}) {
  const language = await getServerLanguage();
  const params = await searchParams;
  const topLimit = parseTopRank(params.rank);
  const mode = parseRankingMode(params.mode);
  const filter = await parseDashboardFilter(searchParams);
  const purchasing = new PurchasingSummaryService(filter);
  const vendors = new VendorSummaryService(filter);
  const drilldown = new ShareDrilldownService(filter);
  const [
    topVendors,
    materialVolumeByVendor,
    topVendorsByFactory,
    volumeByFactory,
    provinceVolumes,
    materialVolumeByProvince,
    materialVolumeByDistrict,
    materialVolumeBySubdistrict,
    vendorDrilldown,
    provinceDrilldown,
  ] = await Promise.all([
    vendors.getTopVendors(topLimit),
    mode === "vendor"
      ? vendors.getMaterialVolumeByVendor()
      : Promise.resolve([]),
    vendors.getTopVendorsByFactory(topLimit),
    purchasing.getPurchaseVolumeByFactory(),
    purchasing.getProvinceSourceVolumes(),
    mode === "province"
      ? purchasing.getMaterialVolumeByProvinceAndFactory()
      : Promise.resolve([]),
    mode === "district"
      ? purchasing.getMaterialVolumeByAreaAndFactory("district")
      : Promise.resolve([]),
    mode === "subdistrict"
      ? purchasing.getMaterialVolumeByAreaAndFactory("subdistrict")
      : Promise.resolve([]),
    drilldown.getVendorDrilldown(topLimit),
    drilldown.getProvinceDrilldown(topLimit),
  ]);

  return (
    <TopVendorsPageView
      language={language}
      materialVolumeByDistrict={materialVolumeByDistrict}
      materialVolumeByProvince={materialVolumeByProvince}
      materialVolumeBySubdistrict={materialVolumeBySubdistrict}
      materialVolumeByVendor={materialVolumeByVendor}
      mode={mode}
      params={params}
      provinceDrilldown={provinceDrilldown}
      provinceVolumes={provinceVolumes}
      topLimit={topLimit}
      topVendors={topVendors}
      topVendorsByFactory={topVendorsByFactory}
      vendorDrilldown={vendorDrilldown}
      volumeByFactory={volumeByFactory}
    />
  );
}
