import { QualityPageView } from "@/src/components/quality/qualityPageView";
import { QualityRiskService } from "@/src/core/services/summary/qualityRisk.service";
import { QualityTrendService } from "@/src/core/services/summary/qualityTrend.service";
import { TestingOverviewService } from "@/src/core/services/summary/testingOverview.service";
import {
  parseDashboardFilter,
  type DashboardSearchParams,
} from "@/src/lib/dashboardFilter";
import { getServerLanguage } from "@/src/lib/language";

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

  return (
    <QualityPageView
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
