import { QualityPageView } from "@/src/components/quality/qualityPageView";
import { QualityRiskService } from "@/src/core/services/summary/qualityRisk.service";
import { QualityTrendService } from "@/src/core/services/summary/qualityTrend.service";
import { TestingOverviewService } from "@/src/core/services/summary/testingOverview.service";
import {
  parseDashboardFilter,
  type DashboardSearchParams,
} from "@/src/lib/dashboardFilter";
import { getServerLanguage } from "@/src/lib/language";
import { AreaNamer } from "@/src/lib/areaNames";
import { thaiRegionLabel } from "@/src/lib/thaiRegions";

export const dynamic = "force-dynamic";

export default async function QualityPage({
  searchParams,
}: {
  searchParams: DashboardSearchParams;
}) {
  const language = await getServerLanguage();
  const filter = await parseDashboardFilter(searchParams);
  const testing = new TestingOverviewService(filter);
  const trend = new QualityTrendService(filter);
  const [
    overviewData,
    factoryData,
    vendorData,
    materialQualityRisk,
    monthlyQuality,
    monthlyQualityByMaterial,
  ] = await Promise.all([
    testing.getMaterialQualityOverview(),
    testing.getMaterialTestingOverviewByFactory(),
    testing.getMaterialTestingOverviewByVendor(),
    new QualityRiskService(filter).getMaterialQualityRisk(null),
    trend.getMonthlyMaterialQuality(),
    trend.getMonthlyQualityByMaterial(),
  ]);

  // The service keys regions by id; name them in the page language.
  // Areas in the page language.
  const names = new AreaNamer(
    await new QualityRiskService(filter).getAreaNames(),
    language,
  );
  const qualityRisk = {
    ...materialQualityRisk,
    province: names.rows(materialQualityRisk.province),
    district: names.rows(materialQualityRisk.district),
    subdistrict: names.rows(materialQualityRisk.subdistrict),
    region: materialQualityRisk.region.map((row) => ({
      ...row,
      regionName: thaiRegionLabel(row.regionName ?? "", language),
    })),
  };

  return (
    <QualityPageView
      factoryData={factoryData}
      language={language}
      materialQualityRisk={qualityRisk}
      monthlyQuality={monthlyQuality}
      monthlyQualityByMaterial={monthlyQualityByMaterial}
      overviewData={overviewData}
      vendorData={vendorData}
    />
  );
}
