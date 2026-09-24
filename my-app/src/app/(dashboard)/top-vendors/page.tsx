import { DashboardFilterShell } from "@/src/components/dashboard/dashboardFilterShell";
import { ThemedPieChart } from "@/src/components/charts/pieChart";
import { TopByFactory } from "@/src/components/dashboard/topByFactory";
import { TopRankingChart } from "@/src/components/dashboard/topRankingView";
import { KpiRow, KpiTile } from "@/src/components/layout/kpiTile";
import { Panel, PanelHeader } from "@/src/components/layout/panel";
import { PageHeader } from "@/src/components/layout/pageHeader";
import { application } from "@/src/core/application";
import { PurchasingSummaryService } from "@/src/core/services/summary/purchasing.service";
import { VendorSummaryService } from "@/src/core/services/summary/vendor.service";
import { buildStackedBarData } from "@/src/lib/chartData";
import {
  parseDashboardFilter,
  type DashboardSearchParams,
} from "@/src/lib/dashboardFilter";
import { decimalFormatter } from "@/src/lib/formatters";

export const dynamic = "force-dynamic";

const topLimit = 10;
const perFactoryLimit = 5;

const percentFormatter = new Intl.NumberFormat("th-TH", {
  maximumFractionDigits: 1,
  minimumFractionDigits: 1,
});

const sumVolume = (items: { totalVolumeTon: number }[]) =>
  items.reduce((sum, item) => sum + item.totalVolumeTon, 0);

const sharePercent = (part: number, total: number) =>
  percentFormatter.format(total > 0 ? (part / total) * 100 : 0);

const pieSlices = (
  top: { name: string; totalVolumeTon: number }[],
  othersVolumeTon: number,
  othersLabel: string,
) => [
  ...top.map((item) => ({ name: item.name, value: item.totalVolumeTon })),
  ...(othersVolumeTon > 0
    ? [
        {
          color: "var(--surface-tertiary)",
          name: othersLabel,
          value: othersVolumeTon,
        },
      ]
    : []),
];

const rankLabels = (categories: string[]) =>
  categories.map((name, index) => `${index + 1}. ${name}`);

export default async function TopVendorsPage({
  searchParams,
}: {
  searchParams: DashboardSearchParams;
}) {
  const page = application.pages.getRequired("topVendors");
  const params = await searchParams;
  const filter = await parseDashboardFilter(searchParams);
  const purchasing = new PurchasingSummaryService(filter);
  const vendors = new VendorSummaryService(filter);
  const [
    filterOptions,
    topVendors,
    materialVolumeByVendor,
    topVendorsByFactory,
    volumeByFactory,
    provinceVolumes,
    materialVolumeByProvince,
  ] = await Promise.all([
    vendors.getFilterOptions(),
    vendors.getTopVendors(topLimit),
    vendors.getMaterialVolumeByVendor(),
    vendors.getTopVendorsByFactory(perFactoryLimit),
    purchasing.getPurchaseVolumeByFactory(),
    purchasing.getProvinceSourceVolumes(),
    purchasing.getMaterialVolumeByProvinceAndFactory(),
  ]);
  const totalVolumeTon = sumVolume(volumeByFactory);

  // Vendor mode
  const vendorTop = topVendors.map((item) => ({
    name: item.vendor,
    totalVolumeTon: item.totalVolumeTon,
  }));
  const vendorStacked = buildStackedBarData(
    materialVolumeByVendor,
    vendorTop.map((item) => item.name),
    (item) => item.vendor,
    (item) => item.materialDescription,
    (item) => item.totalVolumeTon,
  );

  // Province mode: rows come per factory, so sum them per province first.
  const provinceTotals = new Map<string, number>();

  provinceVolumes.forEach((item) => {
    provinceTotals.set(
      item.provinceName,
      (provinceTotals.get(item.provinceName) ?? 0) + item.totalVolumeTon,
    );
  });

  const provinceTop = Array.from(provinceTotals, ([name, total]) => ({
    name,
    totalVolumeTon: total,
  }))
    .sort((first, second) => second.totalVolumeTon - first.totalVolumeTon)
    .slice(0, topLimit);
  const provinceStacked = buildStackedBarData(
    materialVolumeByProvince,
    provinceTop.map((item) => item.name),
    (item) => item.provinceName,
    (item) => item.materialDescription,
    (item) => item.totalVolumeTon,
  );
  const vendorTopTotal = sumVolume(vendorTop);
  const provinceTopTotal = sumVolume(provinceTop);

  return (
    <>
      <PageHeader page={page} />

      <DashboardFilterShell filter={filter} options={filterOptions}>
        <KpiRow>
          <KpiTile
            hint={vendorTop[0]?.name}
            label="ผู้ขายอันดับ 1"
            unit="ตัน"
            value={decimalFormatter.format(vendorTop[0]?.totalVolumeTon ?? 0)}
          />
          <KpiTile
            hint={`รวม ${decimalFormatter.format(vendorTopTotal)} ตัน จาก ${decimalFormatter.format(totalVolumeTon)} ตัน`}
            label="ส่วนแบ่ง Top 10 ผู้ขาย"
            tone="success"
            unit="%"
            value={sharePercent(vendorTopTotal, totalVolumeTon)}
          />
          <KpiTile
            hint={provinceTop[0]?.name}
            label="จังหวัดอันดับ 1"
            tone="warning"
            unit="ตัน"
            value={decimalFormatter.format(provinceTop[0]?.totalVolumeTon ?? 0)}
          />
          <KpiTile
            hint={`รวม ${decimalFormatter.format(provinceTopTotal)} ตัน จาก ${decimalFormatter.format(totalVolumeTon)} ตัน`}
            label="ส่วนแบ่ง Top 10 จังหวัด"
            tone="danger"
            unit="%"
            value={sharePercent(provinceTopTotal, totalVolumeTon)}
          />
        </KpiRow>

        <TopRankingChart
          charts={{
            vendor: {
              ...vendorStacked,
              categories: rankLabels(vendorStacked.categories),
            },
            province: {
              ...provinceStacked,
              categories: rankLabels(provinceStacked.categories),
            },
          }}
          initialMode={params.mode === "province" ? "province" : "vendor"}
        />

        <div className="grid min-w-0 grid-cols-1 gap-5 xl:grid-cols-2">
          <Panel>
            <PanelHeader
              description="สัดส่วนปริมาณรับซื้อของ Top 10 เทียบกับผู้ขายรายอื่นทั้งหมด"
              title="ส่วนแบ่ง Top 10 ผู้ขาย"
            />
            <ThemedPieChart
              height={440}
              slices={pieSlices(
                vendorTop,
                Math.max(0, totalVolumeTon - vendorTopTotal),
                "ผู้ขายรายอื่น",
              )}
              valueSuffix=" ตัน"
            />
          </Panel>
          <Panel>
            <PanelHeader
              description="สัดส่วนปริมาณรับซื้อจาก 10 จังหวัดแรก เทียบกับจังหวัดอื่นทั้งหมด"
              title="ส่วนแบ่ง Top 10 จังหวัด"
            />
            <ThemedPieChart
              height={440}
              slices={pieSlices(
                provinceTop,
                Math.max(0, totalVolumeTon - provinceTopTotal),
                "จังหวัดอื่น",
              )}
              valueSuffix=" ตัน"
            />
          </Panel>
        </div>

        <TopByFactory
          data={topVendorsByFactory.map((item) => ({
            factoryCode: item.factoryCode,
            factoryLabel: item.factoryLabel,
            name: item.vendor,
            rank: item.rank,
            totalVolumeTon: item.totalVolumeTon,
          }))}
          description="ผู้ขาย 5 อันดับแรกของแต่ละโรงงาน ความยาวแถบเทียบกับอันดับ 1 ของโรงงานนั้น"
          title="Top 5 ผู้ขายรายโรงงาน"
        />
      </DashboardFilterShell>
    </>
  );
}
