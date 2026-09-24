import { DashboardFilterShell } from "@/src/components/dashboard/dashboardFilterShell";
import { MaterialQualityRiskTable } from "@/src/components/dashboard/qualityRiskTable";
import { MaterialTestingOverview } from "@/src/components/dashboard/testingOverview";
import { KpiRow, KpiTile } from "@/src/components/layout/kpiTile";
import { PageHeader } from "@/src/components/layout/pageHeader";
import { application } from "@/src/core/application";
import { QualitySummaryService } from "@/src/core/services/summary/quality.service";
import {
  parseDashboardFilter,
  type DashboardSearchParams,
} from "@/src/lib/dashboardFilter";
import { integerFormatter } from "@/src/lib/formatters";

export const dynamic = "force-dynamic";

const percentFormatter = new Intl.NumberFormat("th-TH", {
  maximumFractionDigits: 1,
  minimumFractionDigits: 1,
});

export default async function QualityPage({
  searchParams,
}: {
  searchParams: DashboardSearchParams;
}) {
  const page = application.pages.getRequired("quality");
  const filter = await parseDashboardFilter(searchParams);
  const service = new QualitySummaryService(filter);
  const [
    filterOptions,
    overviewData,
    factoryData,
    vendorData,
    materialQualityRisk,
  ] = await Promise.all([
    service.getFilterOptions(),
    service.getMaterialQualityOverview(),
    service.getMaterialTestingOverviewByFactory(),
    service.getMaterialTestingOverviewByVendor(),
    service.getMaterialQualityRisk(),
  ]);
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
      <PageHeader page={page} />

      <DashboardFilterShell filter={filter} options={filterOptions}>
        <KpiRow>
          <KpiTile
            label="เอกสารรับซื้อทั้งหมด"
            unit="เอกสาร"
            value={integerFormatter.format(totalDocuments)}
          />
          <KpiTile
            hint="มีผลทดสอบอย่างน้อย 1 รายการ นอกจาก DRC"
            label="เอกสารที่ทดสอบ"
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
            label="ความครอบคลุม DRC"
            tone="warning"
            unit="%"
            value={
              drcCoverage
                ? percentFormatter.format(drcCoverage.coveragePercent)
                : "-"
            }
          />
          <KpiTile
            hint={lowestCoverage?.testName}
            label="ครอบคลุมต่ำสุด"
            tone="danger"
            unit="%"
            value={
              lowestCoverage
                ? percentFormatter.format(lowestCoverage.coveragePercent)
                : "-"
            }
          />
        </KpiRow>

        <MaterialTestingOverview
          description="ความครอบคลุมและค่าเฉลี่ยของรายการทดสอบ ภาพรวม รายโรงงาน และรายผู้ขาย"
          factoryData={factoryData}
          overviewData={overviewData}
          title="ความครอบคลุมการทดสอบ"
          vendorData={vendorData}
        />

        <MaterialQualityRiskTable
          description="คุณภาพวัตถุดิบเฉลี่ย แยกตามจังหวัด อำเภอ และผู้ขาย"
          districtData={materialQualityRisk.district}
          provinceData={materialQualityRisk.province}
          title="คุณภาพวัตถุดิบ"
          vendorData={materialQualityRisk.vendor}
        />
      </DashboardFilterShell>
    </>
  );
}
