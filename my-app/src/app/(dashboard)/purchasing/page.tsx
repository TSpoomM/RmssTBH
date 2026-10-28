import { ThemedPieChart } from "@/src/components/charts/pieChart";
import { ThemedRankedBarChart } from "@/src/components/charts/rankedBarChart";
import { MaterialSourceVolumeChart } from "@/src/components/dashboard/provinceVolumeChart";
import { presentPurchasingStats } from "@/src/components/dashboard/purchasingStats";
import { TrendChartCard } from "@/src/components/dashboard/trendChartCard";
import { KpiRow, KpiTile } from "@/src/components/layout/kpiTile";
import { PageHeader } from "@/src/components/layout/pageHeader";
import { Panel, PanelHeader } from "@/src/components/layout/panel";
import { PurchasingSummaryService } from "@/src/core/services/summary/purchasing.service";
import { getDictionary } from "@/src/i18n/dictionary";
import {
  collectMonths,
  overallSeriesId,
  pivotMonthlySeries,
} from "@/src/lib/chartData";
import {
  parseDashboardFilter,
  type DashboardSearchParams,
} from "@/src/lib/dashboardFilter";
import { getServerLanguage } from "@/src/lib/language";

export const dynamic = "force-dynamic";

export default async function PurchasingPage({
  searchParams,
}: {
  searchParams: DashboardSearchParams;
}) {
  const language = await getServerLanguage();
  const dictionary = getDictionary(language);
  const t = dictionary.pages.purchasing;
  const filter = await parseDashboardFilter(searchParams);
  const service = new PurchasingSummaryService(filter);
  const [
    summaryStats,
    monthlyVolume,
    monthlyVolumeByMaterial,
    volumeByFactory,
    volumeByMaterial,
    materialVolumeByProvince,
    materialVolumeByDistrict,
    materialVolumeBySubdistrict,
  ] = await Promise.all([
    service.getSummaryStats(),
    service.getMonthlyPurchaseVolume(),
    service.getMonthlyPurchaseVolumeByMaterial(),
    service.getPurchaseVolumeByFactory(),
    service.getVolumeByMaterial(),
    service.getMaterialVolumeByProvinceAndFactory(),
    service.getMaterialVolumeByAreaAndFactory("district"),
    service.getMaterialVolumeByAreaAndFactory("subdistrict"),
  ]);
  const months = collectMonths(monthlyVolume);
  const factorySeries = pivotMonthlySeries(
    monthlyVolume,
    months,
    (row) => row.factoryCode,
    (row) => row.factoryLabel,
    (row) => row.totalVolumeTon,
  );
  const materialSeries = pivotMonthlySeries(
    monthlyVolumeByMaterial,
    months,
    (row) => row.materialDescription,
    (row) => row.materialDescription,
    (row) => row.totalVolumeTon,
  );
  const totalSeries = {
    id: overallSeriesId,
    name: t.trendTotalSeriesName,
    data: months.map((month) =>
      monthlyVolume
        .filter((row) => row.month === month)
        .reduce((sum, row) => sum + row.totalVolumeTon, 0),
    ),
  };
  const excludingThungsong = monthlyVolume.filter(
    (row) => row.factoryCode !== "H1",
  );
  const excludingThungsongSeries = {
    id: "__excluding_thungsong__",
    name: t.trendExcludingThungsong,
    data: months.map((month) => {
      const rows = excludingThungsong.filter((row) => row.month === month);
      return rows.length
        ? rows.reduce((sum, row) => sum + row.totalVolumeTon, 0)
        : null;
    }),
  };

  return (
    <>
      <PageHeader language={language} pageKey="purchasing" />

      <div className="flex min-w-0 flex-col gap-5">
        <KpiRow>
          {presentPurchasingStats(summaryStats, language).map((stat) => (
            <KpiTile
              key={stat.id}
              hint={stat.description}
              label={stat.label}
              tone={stat.tone}
              unit={stat.unit}
              value={stat.value}
            />
          ))}
        </KpiRow>

        <TrendChartCard
          description={t.trendDescription}
          language={language}
          months={months}
          title={t.trendTitle}
          views={[
            {
              id: "factory",
              label: t.trendByFactory,
              series: factorySeries,
              valueSuffix: dictionary.charts.tonSuffix,
              valueDecimals: 2,
              yAxisTitle: t.tonAxis,
            },
            {
              id: "material",
              label: t.trendByMaterial,
              series: materialSeries,
              valueSuffix: dictionary.charts.tonSuffix,
              valueDecimals: 2,
              yAxisTitle: t.tonAxis,
            },
            {
              id: "total",
              label: t.trendTotal,
              series: [totalSeries, excludingThungsongSeries],
              valueSuffix: dictionary.charts.tonSuffix,
              valueDecimals: 2,
              yAxisTitle: t.tonAxis,
            },
          ]}
        />

        <div className="grid min-w-0 grid-cols-1 gap-5 xl:grid-cols-2">
          <Panel>
            <PanelHeader
              description={t.shareByFactoryDescription}
              title={t.shareByFactoryTitle}
            />
            <ThemedPieChart
              height={400}
              language={language}
              slices={volumeByFactory.map((item) => ({
                name: item.factoryLabel,
                value: item.totalVolumeTon,
              }))}
              valueSuffix={dictionary.charts.tonSuffix}
            />
          </Panel>
          <Panel>
            <PanelHeader
              description={t.byMaterialDescription}
              title={t.byMaterialTitle}
            />
            <ThemedRankedBarChart
              items={volumeByMaterial.map((item) => ({
                name: item.materialDescription,
                value: item.totalVolumeTon,
              }))}
              labelWidth={310}
              valueSuffix={dictionary.charts.tonSuffix}
              xAxisTitle={dictionary.charts.tonUnit}
            />
          </Panel>
        </div>

        <MaterialSourceVolumeChart
          language={language}
          materialVolumeByProvince={materialVolumeByProvince}
          materialVolumeByDistrict={materialVolumeByDistrict}
          materialVolumeBySubdistrict={materialVolumeBySubdistrict}
        />
      </div>
    </>
  );
}
