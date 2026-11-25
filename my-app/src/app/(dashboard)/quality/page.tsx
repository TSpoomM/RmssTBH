import { QualityPageView } from "@/src/components/pages/quality/pageView";
import { QualityRiskService } from "@/src/core/services/dashboard/qualityRisk";
import { QualityTrendService } from "@/src/core/services/dashboard/qualityTrend";
import { TestingOverviewService } from "@/src/core/services/dashboard/testingOverview";
import {
  parseDashboardFilter,
  type DashboardSearchParams,
} from "@/src/lib/dashboard/filter";
import { getServerLanguage } from "@/src/lib/language/server";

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
  const risk = new QualityRiskService(filter);
  const [
    areaNames,
    overviewData,
    factoryData,
    vendorData,
    materialQualityRisk,
    monthlyQuality,
    monthlyQualityByMaterial,
  ] = await Promise.all([
    risk.getAreaNames(),
    testing.getMaterialQualityOverview(),
    testing.getMaterialTestingOverviewByFactory(),
    testing.getMaterialTestingOverviewByVendor(),
    risk.getMaterialQualityRisk(null),
    trend.getMonthlyMaterialQuality(),
    trend.getMonthlyQualityByMaterial(),
  ]);

  return (
    <QualityPageView
      areaNames={areaNames}
      factoryData={factoryData}
      language={language}
      materialQualityRisk={materialQualityRisk}
      monthlyQuality={monthlyQuality}
      monthlyQualityByMaterial={monthlyQualityByMaterial}
      overviewData={overviewData}
      vendorData={vendorData}
    />
  );
}
