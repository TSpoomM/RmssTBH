import { DrcPageView } from "@/src/components/drc/drcPageView";
import { DrcSummaryService } from "@/src/core/services/summary/drc.service";
import { DrcDrilldownService } from "@/src/core/services/summary/drcDrilldown.service";
import {
  parseDashboardFilter,
  type DashboardSearchParams,
} from "@/src/lib/dashboardFilter";
import { getServerLanguage } from "@/src/lib/language";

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
    drcByVendor,
    drcByFactory,
    monthlyByVendor,
    monthlyByFactory,
    monthlyByMaterial,
    drcByProvince,
    drcByDistrict,
    drcBySubdistrict,
    vendorDrilldown,
    factoryDrilldown,
    materialDrilldown,
    provinceDrilldown,
    districtDrilldown,
    subdistrictDrilldown,
  ] = await Promise.all([
    service.getMaterialDrcByVendor(),
    service.getMaterialDrcByFactory(),
    service.getMonthlyDrcByVendor(),
    service.getMonthlyDrcByFactory(),
    service.getMonthlyDrcByMaterial(),
    service.getMaterialDrcByArea("province"),
    service.getMaterialDrcByArea("district"),
    service.getMaterialDrcByArea("subdistrict"),
    drilldown.getDrilldown("vendor"),
    drilldown.getDrilldown("factory"),
    drilldown.getDrilldown("material"),
    drilldown.getDrilldown("province"),
    drilldown.getDrilldown("district"),
    drilldown.getDrilldown("subdistrict"),
  ]);

  return (
    <DrcPageView
      drcByDistrict={drcByDistrict}
      drcByFactory={drcByFactory}
      drcByProvince={drcByProvince}
      drcBySubdistrict={drcBySubdistrict}
      drcByVendor={drcByVendor}
      drilldowns={{
        vendor: vendorDrilldown,
        factory: factoryDrilldown,
        material: materialDrilldown,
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
