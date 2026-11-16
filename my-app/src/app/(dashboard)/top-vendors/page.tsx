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
  const areaNames = await purchasing.getAreaNames();

  return (
    <TopVendorsPageView
      areaNames={areaNames}
      factoryDrilldown={factoryDrilldown}
      materialDrilldown={materialDrilldown}
      materialVolumes={materialVolumes}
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
      vendorDrilldown={vendorDrilldown}
      volumeByFactory={volumeByFactory}
    />
  );
}
