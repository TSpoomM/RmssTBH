import { DrcPageView } from "@/src/components/pages/drc/pageView";
import { DrcSummaryService } from "@/src/core/services/dashboard/drc";
import { DrcDrilldownService } from "@/src/core/services/dashboard/drcDrilldown";
import {
  parseDashboardFilter,
  type DashboardSearchParams,
} from "@/src/lib/dashboard/filter";
import { getServerLanguage } from "@/src/lib/language/server";

export const dynamic = "force-dynamic";

export default async function DrcPage({
  searchParams,
}: {
  searchParams: DashboardSearchParams;
}) {
  const language = await getServerLanguage();
  const filter = await parseDashboardFilter(searchParams);
  const service = new DrcSummaryService(filter);
  const drilldown = new DrcDrilldownService(filter);
  const [
    areaNames,
    drcByVendor,
    drcByFactory,
    monthlyByVendor,
    monthlyByFactory,
    monthlyByMaterial,
    drcByRegion,
    drcByProvince,
    drcByDistrict,
    drcBySubdistrict,
    vendorDrilldown,
    factoryDrilldown,
    materialDrilldown,
    regionDrilldown,
    provinceDrilldown,
    districtDrilldown,
    subdistrictDrilldown,
  ] = await Promise.all([
    service.getAreaNames(),
    service.getMaterialDrcByVendor(),
    service.getMaterialDrcByFactory(),
    service.getMonthlyDrcByVendor(),
    service.getMonthlyDrcByFactory(),
    service.getMonthlyDrcByMaterial(),
    service.getMaterialDrcByArea("region"),
    service.getMaterialDrcByArea("province"),
    service.getMaterialDrcByArea("district"),
    service.getMaterialDrcByArea("subdistrict"),
    drilldown.getDrilldown("vendor"),
    drilldown.getDrilldown("factory"),
    drilldown.getDrilldown("material"),
    drilldown.getDrilldown("region"),
    drilldown.getDrilldown("province"),
    drilldown.getDrilldown("district"),
    drilldown.getDrilldown("subdistrict"),
  ]);

  return (
    <DrcPageView
      areaNames={areaNames}
      drcByDistrict={drcByDistrict}
      drcByFactory={drcByFactory}
      drcByProvince={drcByProvince}
      drcByRegion={drcByRegion}
      drcBySubdistrict={drcBySubdistrict}
      drcByVendor={drcByVendor}
      drilldowns={{
        vendor: vendorDrilldown,
        factory: factoryDrilldown,
        material: materialDrilldown,
        region: regionDrilldown,
        province: provinceDrilldown,
        district: districtDrilldown,
        subdistrict: subdistrictDrilldown,
      }}
      language={language}
      monthlyByFactory={monthlyByFactory}
      monthlyByMaterial={monthlyByMaterial}
      monthlyByVendor={monthlyByVendor}
    />
  );
}
