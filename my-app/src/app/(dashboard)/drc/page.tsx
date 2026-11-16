import type { DrcDrilldownModel } from "@/src/core/models/dashboard/drcDrilldown.model";

import { DrcPageView } from "@/src/components/drc/drcPageView";
import { DrcSummaryService } from "@/src/core/services/summary/drc.service";
import { DrcDrilldownService } from "@/src/core/services/summary/drcDrilldown.service";
import {
  parseDashboardFilter,
  type DashboardSearchParams,
} from "@/src/lib/dashboardFilter";
import { getServerLanguage } from "@/src/lib/language";
import { AreaNamer } from "@/src/lib/areaNames";
import { labelRegionRows } from "@/src/lib/thaiRegions";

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
  // The services key regions by id; name them in the page language.
  const regionNames: DrcDrilldownModel = {
    monthly: labelRegionRows(regionDrilldown.monthly, language),
    partners: labelRegionRows(regionDrilldown.partners, language),
    trips: labelRegionRows(regionDrilldown.trips, language),
  };
  // Areas are named in English ("Subdistrict / District / Province"); on
  // Thai pages every place a name appears gets the Thai one, so the pies and
  // their drilldowns still match by name.
  const names = new AreaNamer(await service.getAreaNames(), language);
  const nameAreas = <T extends { name: string }>(rows: T[]) =>
    rows.map((row) => ({ ...row, name: names.path(row.name) }));
  const nameDrilldown = (model: DrcDrilldownModel): DrcDrilldownModel => ({
    monthly: nameAreas(model.monthly),
    partners: nameAreas(model.partners),
    trips: nameAreas(model.trips),
  });

  return (
    <DrcPageView
      drcByDistrict={nameAreas(drcByDistrict)}
      drcByFactory={drcByFactory}
      drcByProvince={nameAreas(drcByProvince)}
      drcByRegion={labelRegionRows(drcByRegion, language)}
      drcBySubdistrict={nameAreas(drcBySubdistrict)}
      drcByVendor={drcByVendor}
      drilldowns={{
        // A vendor's partners are the provinces it delivers from.
        vendor: {
          ...vendorDrilldown,
          partners: vendorDrilldown.partners.map((row) => ({
            ...row,
            partnerName: names.province(row.partnerName),
          })),
        },
        factory: factoryDrilldown,
        material: materialDrilldown,
        region: regionNames,
        province: nameDrilldown(provinceDrilldown),
        district: nameDrilldown(districtDrilldown),
        subdistrict: nameDrilldown(subdistrictDrilldown),
      }}
      language={language}
      monthlyByFactory={monthlyByFactory}
      monthlyByMaterial={monthlyByMaterial}
      monthlyByVendor={monthlyByVendor}
    />
  );
}
