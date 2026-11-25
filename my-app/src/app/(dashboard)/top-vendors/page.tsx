import { TopVendorsPageView } from "@/src/components/pages/topRank/pageView";
import { ShareDrilldownService } from "@/src/core/services/dashboard/shareDrilldown";
import { PurchasingSummaryService } from "@/src/core/services/dashboard/purchasing";
import { VendorSummaryService } from "@/src/core/services/dashboard/vendors";
import {
  parseDashboardFilter,
  type DashboardSearchParams,
} from "@/src/lib/dashboard/filter";
import { parseRankingMode } from "@/src/lib/dashboard/mode";
import { getServerLanguage } from "@/src/lib/language/server";
import { parseTopRank } from "@/src/lib/dashboard/rank";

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
    areaNames,
    topVendors,
    materialVolumeByVendor,
    volumeByFactory,
    provinceVolumes,
    materialVolumeByProvince,
    materialVolumeByDistrict,
    materialVolumeBySubdistrict,
    vendorDrilldown,
    provinceDrilldown,
    factoryDrilldown,
    materialDrilldown,
    materialVolumes,
  ] = await Promise.all([
    purchasing.getAreaNames(),
    vendors.getTopVendors(topLimit),
    mode === "vendor"
      ? vendors.getMaterialVolumeByVendor()
      : Promise.resolve([]),
    purchasing.getPurchaseVolumeByFactory(),
    purchasing.getProvinceSourceVolumes(),
    // Regions are summed from the provinces.
    mode === "province" || mode === "region"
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
    drilldown.getFactoryDrilldown(),
    drilldown.getMaterialDrilldown(),
    drilldown.getMaterialVolumes(),
  ]);

  return (
    <TopVendorsPageView
      areaNames={areaNames}
      factoryDrilldown={factoryDrilldown}
      language={language}
      materialDrilldown={materialDrilldown}
      materialVolumeByDistrict={materialVolumeByDistrict}
      materialVolumeByProvince={materialVolumeByProvince}
      materialVolumeBySubdistrict={materialVolumeBySubdistrict}
      materialVolumeByVendor={materialVolumeByVendor}
      materialVolumes={materialVolumes}
      mode={mode}
      params={params}
      provinceDrilldown={provinceDrilldown}
      provinceVolumes={provinceVolumes}
      topLimit={topLimit}
      topVendors={topVendors}
      vendorDrilldown={vendorDrilldown}
      volumeByFactory={volumeByFactory}
    />
  );
}
