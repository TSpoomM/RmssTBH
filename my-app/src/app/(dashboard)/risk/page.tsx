import { DashboardFilterShell } from "@/src/components/dashboard/dashboardFilterShell";
import { TrendChartCard } from "@/src/components/dashboard/trendChartCard";
import { VendorDependencyRiskTable } from "@/src/components/dashboard/vendorRiskTable";
import { KpiRow, KpiTile } from "@/src/components/layout/kpiTile";
import { PageHeader } from "@/src/components/layout/pageHeader";
import type { VendorDependencyRiskLevel } from "@/src/core/models/dashboard/vendorRisk.model";
import { VendorSummaryService } from "@/src/core/services/summary/vendor.service";
import { getDictionary } from "@/src/i18n/dictionary";
import {
  parseDashboardFilter,
  type DashboardSearchParams,
} from "@/src/lib/dashboardFilter";
import { collectMonths, pivotMonthlySeries } from "@/src/lib/chartData";
import { getServerLanguage } from "@/src/lib/language";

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
  const language = await getServerLanguage();
  const t = getDictionary(language).pages.risk;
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
      <PageHeader language={language} pageKey="risk" />

      <DashboardFilterShell filter={filter} language={language} options={filterOptions}>
        <KpiRow>
          <KpiTile
            label={t.kpiHigh}
            tone="danger"
            unit={t.factoryUnit}
            value={String(countByLevel("high"))}
          />
          <KpiTile
            label={t.kpiMedium}
            tone="warning"
            unit={t.factoryUnit}
            value={String(countByLevel("medium"))}
          />
          <KpiTile
            label={t.kpiLow}
            tone="success"
            unit={t.factoryUnit}
            value={String(countByLevel("low"))}
          />
          <KpiTile
            hint={mostDependent?.factoryLabel}
            label={t.kpiTopShare}
            unit="%"
            value={
              mostDependent
                ? percentFormatter.format(mostDependent.topVendorShare)
                : "-"
            }
          />
        </KpiRow>

        <TrendChartCard
          description={t.trendDescription}
          language={language}
          months={months}
          title={t.trendTitle}
          views={[
            {
              id: "share",
              label: t.trendSeriesLabel,
              series: pivotMonthlySeries(
                monthlyShare,
                months,
                (row) => row.factoryCode,
                (row) => row.factoryLabel,
                (row) => row.topVendorShare,
              ),
              valueSuffix: "%",
              valueDecimals: 1,
              yAxisTitle: t.trendYAxis,
              yMin: 0,
              yMax: 100,
              plotLines: [
                { value: 50, label: t.plotLineHigh, color: "var(--danger)" },
                { value: 30, label: t.plotLineMedium, color: "var(--warning)" },
              ],
            },
          ]}
        />

        <VendorDependencyRiskTable
          data={vendorDependencyRisk}
          description={t.tableDescription}
          language={language}
          title={t.tableTitle}
        />
      </DashboardFilterShell>
    </>
  );
}
