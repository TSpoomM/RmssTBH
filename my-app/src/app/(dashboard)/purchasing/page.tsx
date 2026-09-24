import { ThemedPieChart } from "@/src/components/charts/pieChart";
import { ThemedRankedBarChart } from "@/src/components/charts/rankedBarChart";
import { DashboardFilterShell } from "@/src/components/dashboard/dashboardFilterShell";
import { ProvinceSourceVolumeChart } from "@/src/components/dashboard/provinceVolumeChart";
import { TrendChartCard } from "@/src/components/dashboard/trendChartCard";
import { KpiRow, KpiTile } from "@/src/components/layout/kpiTile";
import { PageHeader } from "@/src/components/layout/pageHeader";
import { Panel, PanelHeader } from "@/src/components/layout/panel";
import { application } from "@/src/core/application";
import { PurchasingSummaryService } from "@/src/core/services/summary/purchasing.service";
import {
  collectMonths,
  overallSeriesId,
  pivotMonthlySeries,
} from "@/src/lib/chartData";
import {
  parseDashboardFilter,
  type DashboardSearchParams,
} from "@/src/lib/dashboardFilter";

export const dynamic = "force-dynamic";

export default async function PurchasingPage({
  searchParams,
}: {
  searchParams: DashboardSearchParams;
}) {
  const page = application.pages.getRequired("purchasing");
  const filter = await parseDashboardFilter(searchParams);
  const service = new PurchasingSummaryService(filter);
  const [
    filterOptions,
    summaryStats,
    monthlyVolume,
    volumeByFactory,
    volumeByMaterial,
    materialVolumeByProvince,
  ] = await Promise.all([
    service.getFilterOptions(),
    service.getSummaryStats(),
    service.getMonthlyPurchaseVolume(),
    service.getPurchaseVolumeByFactory(),
    service.getVolumeByMaterial(),
    service.getMaterialVolumeByProvinceAndFactory(),
  ]);
  const months = collectMonths(monthlyVolume);
  const factorySeries = pivotMonthlySeries(
    monthlyVolume,
    months,
    (row) => row.factoryCode,
    (row) => row.factoryLabel,
    (row) => row.totalVolumeTon,
  );
  const totalSeries = {
    id: overallSeriesId,
    name: "รวมทุกโรงงาน",
    data: months.map((month) =>
      monthlyVolume
        .filter((row) => row.month === month)
        .reduce((sum, row) => sum + row.totalVolumeTon, 0),
    ),
  };

  return (
    <>
      <PageHeader page={page} />

      <DashboardFilterShell filter={filter} options={filterOptions}>
        <KpiRow>
          {summaryStats.map((stat) => (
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
          description="ปริมาณรับซื้อรวมรายเดือน หน่วย: ตัน"
          months={months}
          title="แนวโน้มปริมาณรับซื้อ"
          views={[
            {
              id: "factory",
              label: "แยกโรงงาน",
              series: factorySeries,
              valueSuffix: " ตัน",
              valueDecimals: 0,
              yAxisTitle: "ตัน",
            },
            {
              id: "total",
              label: "รวมทั้งหมด",
              series: [totalSeries],
              valueSuffix: " ตัน",
              valueDecimals: 0,
              yAxisTitle: "ตัน",
            },
          ]}
        />

        <div className="grid min-w-0 grid-cols-1 gap-5 xl:grid-cols-2">
          <Panel>
            <PanelHeader
              description="สัดส่วนปริมาณรับซื้อรวมของแต่ละโรงงาน"
              title="สัดส่วนตามโรงงาน"
            />
            <ThemedPieChart
              height={400}
              slices={volumeByFactory.map((item) => ({
                name: item.factoryLabel,
                value: item.totalVolumeTon,
              }))}
              valueSuffix=" ตัน"
            />
          </Panel>
          <Panel>
            <PanelHeader
              description="ปริมาณรับซื้อรวมของยางแต่ละประเภท (ตัน)"
              title="ปริมาณตามประเภทยาง"
            />
            <ThemedRankedBarChart
              items={volumeByMaterial.map((item) => ({
                name: item.materialDescription,
                value: Math.round(item.totalVolumeTon),
              }))}
              labelWidth={310}
              valueSuffix=" ตัน"
              xAxisTitle="ตัน"
            />
          </Panel>
        </div>

        <ProvinceSourceVolumeChart
          materialVolumeByProvince={materialVolumeByProvince}
        />
      </DashboardFilterShell>
    </>
  );
}
