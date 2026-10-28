import { MaterialQualityRiskTable } from "@/src/components/dashboard/qualityRiskTable";
import { MaterialTestingOverview } from "@/src/components/dashboard/testingOverview";
import { QualityTrendCharts } from "@/src/components/dashboard/qualityTrendCharts";
import { KpiRow, KpiTile } from "@/src/components/layout/kpiTile";
import { PageHeader } from "@/src/components/layout/pageHeader";
import { QualitySummaryService } from "@/src/core/services/summary/quality.service";
import { getDictionary } from "@/src/i18n/dictionary";
import { collectMonths } from "@/src/lib/chartData";
import {
  parseDashboardFilter,
  type DashboardSearchParams,
} from "@/src/lib/dashboardFilter";
import { integerFormatter } from "@/src/lib/formatters";
import { getServerLanguage } from "@/src/lib/language";

export const dynamic = "force-dynamic";

const percentFormatter = new Intl.NumberFormat("th-TH", {
  maximumFractionDigits: 2,
  minimumFractionDigits: 2,
});

export default async function QualityPage({
  searchParams,
}: {
  searchParams: DashboardSearchParams;
}) {
  const language = await getServerLanguage();
  const dictionary = getDictionary(language);
  const t = dictionary.pages.quality;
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
  const months = collectMonths(monthlyQuality);
  const totalDocuments = factoryData.reduce(
    (sum, item) => sum + item.totalCount,
    0,
  );
  const testedDocuments = factoryData.reduce(
    (sum, item) => sum + item.testedDocumentCount,
    0,
  );
  const drcCoverage = overviewData.find((item) => item.testName === "DRC");
  const lowestCoverage = [...overviewData].sort(
    (first, second) => first.coveragePercent - second.coveragePercent,
  )[0];

  return (
    <>
      <PageHeader language={language} pageKey="quality" />

      <div className="flex min-w-0 flex-col gap-5">
        <KpiRow>
          <KpiTile
            label={t.kpiTotalDocuments}
            unit={getDictionary(language).testingOverview.documentsUnit}
            value={integerFormatter.format(totalDocuments)}
          />
          <KpiTile
            hint={t.kpiTestedHint}
            label={t.kpiTested}
            tone="success"
            unit="%"
            value={
              totalDocuments > 0
                ? percentFormatter.format(
                    (testedDocuments / totalDocuments) * 100,
                  )
                : "-"
            }
          />
          <KpiTile
            hint={t.kpiDrcCoverageHint}
            label={t.kpiDrcCoverage}
            tone="warning"
            unit="%"
            value={
              totalDocuments > 0 && drcCoverage
                ? percentFormatter.format(drcCoverage.coveragePercent)
                : "-"
            }
          />
          <KpiTile
            hint={lowestCoverage?.testName}
            label={t.kpiLowestCoverage}
            tone="danger"
            unit="%"
            value={
              lowestCoverage
                ? percentFormatter.format(lowestCoverage.coveragePercent)
                : "-"
            }
          />
        </KpiRow>

        <QualityTrendCharts
          byMaterial={monthlyQualityByMaterial}
          language={language}
          months={months}
          overall={monthlyQuality}
        />

        <MaterialTestingOverview
          description={t.testingDescription}
          factoryData={factoryData}
          language={language}
          overviewData={overviewData}
          title={t.testingTitle}
          vendorData={vendorData}
        />

        <MaterialQualityRiskTable
          description={t.riskDescription}
          districtData={materialQualityRisk.district}
          language={language}
          provinceData={materialQualityRisk.province}
          subdistrictData={materialQualityRisk.subdistrict}
          title={t.riskTitle}
          vendorData={materialQualityRisk.vendor}
        />
      </div>
    </>
  );
}
