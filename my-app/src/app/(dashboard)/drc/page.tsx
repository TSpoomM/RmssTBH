import { DrcPieCard } from "@/src/components/dashboard/drcPieCard";
import { TrendChartCard } from "@/src/components/dashboard/trendChartCard";
import { KpiRow, KpiTile } from "@/src/components/layout/kpiTile";
import { PageHeader } from "@/src/components/layout/pageHeader";
import { DrcSummaryService } from "@/src/core/services/summary/drc.service";
import { summarizeDrcPeriod } from "@/src/core/domain/drcSummary";
import { getDictionary } from "@/src/i18n/dictionary";
import { collectMonths, pivotMonthlySeries } from "@/src/lib/chartData";
import {
  parseDashboardFilter,
  type DashboardSearchParams,
} from "@/src/lib/dashboardFilter";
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
  const [
    drcByVendor,
    drcByFactory,
    monthlyByVendor,
    monthlyByFactory,
    monthlyByMaterial,
    drcByProvince,
    drcByDistrict,
    drcBySubdistrict,
  ] = await Promise.all([
    service.getMaterialDrcByVendor(),
    service.getMaterialDrcByFactory(),
    service.getMonthlyDrcByVendor(),
    service.getMonthlyDrcByFactory(),
    service.getMonthlyDrcByMaterial(),
    service.getMaterialDrcByArea("province"),
    service.getMaterialDrcByArea("district"),
    service.getMaterialDrcByArea("subdistrict"),
  ]);
  // Same rows as the factory view, pivoted: one slice per rubber type and one
  // bar per factory.
  const drcByMaterial = drcByFactory.map((row) => ({
    ...row,
    name: row.materialDescription,
    materialDescription: row.name,
  }));
  const period = summarizeDrcPeriod(drcByFactory);
  const months = collectMonths([
    ...monthlyByVendor,
    ...monthlyByFactory,
    ...monthlyByMaterial,
  ]);
  const vendorKeys = [
    ...new Set(
      drcByVendor
        .map((row) => row.vendorKey)
        .filter((key): key is string => Boolean(key)),
    ),
  ];
  const vendorOrder = new Map(vendorKeys.map((key, index) => [key, index]));
  const vendorSeries = pivotMonthlySeries(
    monthlyByVendor,
    months,
    (row) => row.vendorKey,
    (row) => row.vendorName,
    (row) => row.averageDrc,
  ).sort(
    (a, b) => (vendorOrder.get(a.id) ?? 10) - (vendorOrder.get(b.id) ?? 10),
  );
  const factorySeries = pivotMonthlySeries(
    monthlyByFactory,
    months,
    (row) => row.factoryCode,
    (row) => row.factoryLabel,
    (row) => row.averageDrc,
  );
  const materialSeries = pivotMonthlySeries(
    monthlyByMaterial,
    months,
    (row) => row.materialDescription,
    (row) => row.materialDescription,
    (row) => row.averageDrc,
  );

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

        <TrendChartCard
          description={t.trendDescription}
          language={language}
          months={months}
          title={t.trendTitle}
          views={[
            {
              id: "vendor",
              label: t.byVendorTitle,
              series: vendorSeries,
              valueSuffix: "%",
              valueDecimals: 2,
              yAxisTitle: "%DRC",
            },
            {
              id: "factory",
              label: t.byFactoryTitle,
              series: factorySeries,
              valueSuffix: "%",
              valueDecimals: 2,
              yAxisTitle: "%DRC",
            },
            {
              id: "material",
              label: t.byMaterialTitle,
              series: materialSeries,
              valueSuffix: "%",
              valueDecimals: 2,
              yAxisTitle: "%DRC",
            },
          ]}
        />

        <div className="grid min-w-0 grid-cols-1 gap-5 xl:grid-cols-2">
          <DrcPieCard
            data={drcByVendor}
            description={t.byVendorPieDescription}
            language={language}
            title={t.byVendorTitle}
          />
          <DrcPieCard
            data={drcByFactory}
            description={t.byFactoryPieDescription}
            language={language}
            title={t.byFactoryTitle}
          />
          <DrcPieCard
            data={drcByMaterial}
            description={t.byMaterialPieDescription}
            language={language}
            title={t.byMaterialTitle}
          />
          <DrcPieCard
            data={drcByProvince}
            description={t.byProvinceDescription}
            language={language}
            title={t.byProvinceTitle}
          />
          <DrcPieCard
            data={drcByDistrict}
            description={t.byDistrictDescription}
            language={language}
            title={t.byDistrictTitle}
          />
          <DrcPieCard
            data={drcBySubdistrict}
            description={t.bySubdistrictDescription}
            language={language}
            title={t.bySubdistrictTitle}
          />
        </div>
      </div>
    </>
  );
}
