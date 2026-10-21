import { DrcBreakdownExplorer } from "@/src/components/dashboard/drcBreakdownExplorer";
import { KpiRow, KpiTile } from "@/src/components/layout/kpiTile";
import { PageHeader } from "@/src/components/layout/pageHeader";
import { DrcSummaryService } from "@/src/core/services/summary/drc.service";
import { getDictionary } from "@/src/i18n/dictionary";
import {
  parseDashboardFilter,
  type DashboardSearchParams,
} from "@/src/lib/dashboardFilter";
import { summarizeDrcPeriod } from "@/src/core/domain/drcSummary";
import { decimalFormatter } from "@/src/lib/formatters";
import { getServerLanguage } from "@/src/lib/language";

export const dynamic = "force-dynamic";

const drcFormatter = new Intl.NumberFormat("th-TH", {
  maximumFractionDigits: 2,
  minimumFractionDigits: 2,
});

export default async function DrcPage({
  searchParams,
}: {
  searchParams: DashboardSearchParams;
}) {
  const language = await getServerLanguage();
  const dictionary = getDictionary(language);
  const t = dictionary.pages.drc;
  const filter = await parseDashboardFilter(searchParams);
  const service = new DrcSummaryService(filter);
  const [drcByVendor, drcByFactory] = await Promise.all([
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
  const period = summarizeDrcPeriod(drcByFactory);

  return (
    <>
      <PageHeader language={language} pageKey="drc" />

      <div className="flex min-w-0 flex-col gap-5">
        <KpiRow>
          <KpiTile
            hint={t.kpiPeriodHint}
            label={t.kpiPeriod}
            unit="%"
            value={
              period.averageDrc === null
                ? "-"
                : drcFormatter.format(period.averageDrc)
            }
          />
          <KpiTile
            hint={t.kpiVolumeHint}
            label={t.kpiVolume}
            tone="success"
            unit={dictionary.charts.tonUnit}
            value={
              period.averageDrc === null
                ? "-"
                : decimalFormatter.format(period.totalVolumeTon)
            }
          />
          <KpiTile
            hint={period.highest?.name}
            label={t.kpiHighest}
            tone="success"
            unit="%"
            value={
              period.highest ? drcFormatter.format(period.highest.averageDrc) : "-"
            }
          />
          <KpiTile
            hint={period.lowest?.name}
            label={t.kpiLowest}
            tone="warning"
            unit="%"
            value={
              period.lowest ? drcFormatter.format(period.lowest.averageDrc) : "-"
            }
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
      </div>
    </>
  );
}
