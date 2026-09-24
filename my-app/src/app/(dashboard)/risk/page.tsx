import { DashboardFilterShell } from "@/src/components/dashboard/dashboardFilterShell";
import { TrendChartCard } from "@/src/components/dashboard/trendChartCard";
import { VendorDependencyRiskTable } from "@/src/components/dashboard/vendorRiskTable";
import { KpiRow, KpiTile } from "@/src/components/layout/kpiTile";
import { PageHeader } from "@/src/components/layout/pageHeader";
import { application } from "@/src/core/application";
import type { VendorDependencyRiskLevel } from "@/src/core/models/dashboard/vendorRisk.model";
import { VendorSummaryService } from "@/src/core/services/summary/vendor.service";
import {
  parseDashboardFilter,
  type DashboardSearchParams,
} from "@/src/lib/dashboardFilter";
import { collectMonths, pivotMonthlySeries } from "@/src/lib/chartData";

export const dynamic = "force-dynamic";

const percentFormatter = new Intl.NumberFormat("th-TH", {
  maximumFractionDigits: 1,
  minimumFractionDigits: 1,
});

export default async function RiskPage({
  searchParams,
}: {
  searchParams: DashboardSearchParams;
}) {
  const page = application.pages.getRequired("risk");
  const filter = await parseDashboardFilter(searchParams);
  const service = new VendorSummaryService(filter);
  const [filterOptions, monthlyShare, vendorDependencyRisk] = await Promise.all(
    [
      service.getFilterOptions(),
      service.getMonthlyVendorDependency(),
      service.getVendorDependencyRisk(),
    ],
  );
  const months = collectMonths(monthlyShare);
  const countByLevel = (level: VendorDependencyRiskLevel) =>
    vendorDependencyRisk.filter((item) => item.riskLevel === level).length;
  const mostDependent = [...vendorDependencyRisk].sort(
    (first, second) => second.topVendorShare - first.topVendorShare,
  )[0];

  return (
    <>
      <PageHeader page={page} />

      <DashboardFilterShell filter={filter} options={filterOptions}>
        <KpiRow>
          <KpiTile
            label="ความเสี่ยงสูง"
            tone="danger"
            unit="โรงงาน"
            value={String(countByLevel("high"))}
          />
          <KpiTile
            label="ความเสี่ยงปานกลาง"
            tone="warning"
            unit="โรงงาน"
            value={String(countByLevel("medium"))}
          />
          <KpiTile
            label="ความเสี่ยงต่ำ"
            tone="success"
            unit="โรงงาน"
            value={String(countByLevel("low"))}
          />
          <KpiTile
            hint={mostDependent?.factoryLabel}
            label="สัดส่วนผู้ขาย #1 สูงสุด"
            unit="%"
            value={
              mostDependent
                ? percentFormatter.format(mostDependent.topVendorShare)
                : "-"
            }
          />
        </KpiRow>

        <TrendChartCard
          description="สัดส่วนปริมาณรับซื้อของผู้ขายอันดับ 1 ของแต่ละโรงงานในแต่ละเดือน"
          months={months}
          title="แนวโน้มการพึ่งพาผู้ขายอันดับ 1"
          views={[
            {
              id: "share",
              label: "สัดส่วนผู้ขาย #1",
              series: pivotMonthlySeries(
                monthlyShare,
                months,
                (row) => row.factoryCode,
                (row) => row.factoryLabel,
                (row) => row.topVendorShare,
              ),
              valueSuffix: "%",
              valueDecimals: 1,
              yAxisTitle: "% ของปริมาณโรงงาน",
              yMin: 0,
              yMax: 100,
              plotLines: [
                { value: 50, label: "สูง 50%", color: "var(--danger)" },
                { value: 30, label: "ปานกลาง 30%", color: "var(--warning)" },
              ],
            },
          ]}
        />

        <VendorDependencyRiskTable
          data={vendorDependencyRisk}
          description="ภาพรวมทั้งช่วงข้อมูล: ผู้ขายอันดับ 1 และสัดส่วนปริมาณรับซื้อของแต่ละโรงงาน"
          title="ความเสี่ยงการพึ่งพาผู้ขายรายใหญ่ระดับโรงงาน"
        />
      </DashboardFilterShell>
    </>
  );
}
