import { QualityPageView } from "@/src/components/quality/qualityPageView";
import { QualitySummaryService } from "@/src/core/services/summary/quality.service";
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
  const service = new QualitySummaryService(filter);
  const [
    overviewData,
    factoryData,
    vendorData,
    materialQualityRisk,
    monthlyQuality,
    monthlyQualityByMaterial,
  ] = await Promise.all([
    service.getMaterialQualityOverview(),
    service.getMaterialTestingOverviewByFactory(),
    service.getMaterialTestingOverviewByVendor(),
    service.getMaterialQualityRisk(null),
    service.getMonthlyMaterialQuality(),
    service.getMonthlyQualityByMaterial(),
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
