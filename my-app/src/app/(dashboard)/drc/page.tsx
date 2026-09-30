import { DashboardFilterShell } from "@/src/components/dashboard/dashboardFilterShell";
import { DrcBreakdownExplorer } from "@/src/components/dashboard/drcBreakdownExplorer";
import { KpiRow, KpiTile } from "@/src/components/layout/kpiTile";
import { PageHeader } from "@/src/components/layout/pageHeader";
import { DrcSummaryService } from "@/src/core/services/summary/drc.service";
import { getDictionary } from "@/src/i18n/dictionary";
import {
  parseDashboardFilter,
  type DashboardSearchParams,
} from "@/src/lib/dashboardFilter";
import {
  collectMonths,
  formatMonthLabel,
  weightedMonthlySeries,
} from "@/src/lib/chartData";
import { getServerLanguage } from "@/src/lib/language";

export const dynamic = "force-dynamic";

const drcFormatter = new Intl.NumberFormat("th-TH", {
  maximumFractionDigits: 2,
  minimumFractionDigits: 2,
});

const signedFormatter = new Intl.NumberFormat("th-TH", {
  maximumFractionDigits: 2,
  minimumFractionDigits: 2,
  signDisplay: "exceptZero",
});

export default async function DrcPage({
  searchParams,
}: {
  searchParams: DashboardSearchParams;
}) {
  const language = await getServerLanguage();
  const t = getDictionary(language).pages.drc;
  const filter = await parseDashboardFilter(searchParams);
  const service = new DrcSummaryService(filter);
  const [filterOptions, monthlyDrc, drcByVendor, drcByFactory] =
    await Promise.all([
      service.getFilterOptions(),
      service.getMonthlyDrcByFactory(),
      service.getMaterialDrcByVendor(),
      service.getMaterialDrcByFactory(),
    ]);
  // Same rows as the factory view, pivoted: one slice per rubber type and one
  // bar per factory.
  const drcByMaterial = drcByFactory.map((row) => ({
    ...row,
    name: row.materialDescription,
    materialDescription: row.name,
  }));
  const months = collectMonths(monthlyDrc);
  const overall = weightedMonthlySeries(
    monthlyDrc,
    months,
    (row) => row.averageDrc,
    (row) => row.totalVolumeTon,
    t.overallSeriesName,
  );

  const latestMonth = months.at(-1);
  const latestOverall = overall.data.at(-1) ?? null;
  const previousOverall = overall.data.at(-2) ?? null;
  const latestRows = monthlyDrc
    .filter((row) => row.month === latestMonth)
    .sort((first, second) => second.averageDrc - first.averageDrc);
  const highest = latestRows[0];
  const lowest = latestRows.at(-1);
  const latestLabel = latestMonth ? formatMonthLabel(latestMonth, language) : "-";

  return (
    <>
      <PageHeader language={language} pageKey="drc" />

      <DashboardFilterShell filter={filter} language={language} options={filterOptions}>
        <KpiRow>
          <KpiTile
            hint={t.kpiLatestHint(latestLabel)}
            label={t.kpiLatest}
            unit="%"
            value={
              latestOverall === null ? "-" : drcFormatter.format(latestOverall)
            }
          />
          <KpiTile
            hint={t.kpiChangeHint}
            label={t.kpiChange}
            tone={
              latestOverall !== null &&
              previousOverall !== null &&
              latestOverall < previousOverall
                ? "danger"
                : "success"
            }
            unit={t.kpiChangeUnit}
            value={
              latestOverall === null || previousOverall === null
                ? "-"
                : signedFormatter.format(latestOverall - previousOverall)
            }
          />
          <KpiTile
            hint={highest?.factoryLabel}
            label={t.kpiHighest(latestLabel)}
            tone="success"
            unit="%"
            value={highest ? drcFormatter.format(highest.averageDrc) : "-"}
          />
          <KpiTile
            hint={lowest?.factoryLabel}
            label={t.kpiLowest(latestLabel)}
            tone="warning"
            unit="%"
            value={lowest ? drcFormatter.format(lowest.averageDrc) : "-"}
          />
        </KpiRow>

        <DrcBreakdownExplorer
          data={drcByVendor}
          description={t.byVendorDescription}
          language={language}
          selectHint={t.byVendorHint}
          title={t.byVendorTitle}
        />

        <DrcBreakdownExplorer
          data={drcByFactory}
          description={t.byFactoryDescription}
          language={language}
          selectHint={t.byFactoryHint}
          title={t.byFactoryTitle}
        />

        <DrcBreakdownExplorer
          breakdownLabel={t.byMaterialBreakdown}
          data={drcByMaterial}
          description={t.byMaterialDescription}
          language={language}
          selectHint={t.byMaterialHint}
          title={t.byMaterialTitle}
        />
      </DashboardFilterShell>
    </>
  );
}
