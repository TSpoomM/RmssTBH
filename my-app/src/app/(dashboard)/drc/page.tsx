import { DashboardFilterShell } from "@/src/components/dashboard/dashboardFilterShell";
import { DrcBreakdownExplorer } from "@/src/components/dashboard/drcBreakdownExplorer";
import { KpiRow, KpiTile } from "@/src/components/layout/kpiTile";
import { PageHeader } from "@/src/components/layout/pageHeader";
import { application } from "@/src/core/application";
import { DrcSummaryService } from "@/src/core/services/summary/drc.service";
import {
  parseDashboardFilter,
  type DashboardSearchParams,
} from "@/src/lib/dashboardFilter";
import {
  collectMonths,
  formatMonthLabel,
  weightedMonthlySeries,
} from "@/src/lib/chartData";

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
  const page = application.pages.getRequired("drc");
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
  );

  const latestMonth = months.at(-1);
  const latestOverall = overall.data.at(-1) ?? null;
  const previousOverall = overall.data.at(-2) ?? null;
  const latestRows = monthlyDrc
    .filter((row) => row.month === latestMonth)
    .sort((first, second) => second.averageDrc - first.averageDrc);
  const highest = latestRows[0];
  const lowest = latestRows.at(-1);
  const latestLabel = latestMonth ? formatMonthLabel(latestMonth) : "-";

  return (
    <>
      <PageHeader page={page} />

      <DashboardFilterShell filter={filter} options={filterOptions}>
        <KpiRow>
          <KpiTile
            hint={`รวมทุกสาขา · ${latestLabel}`}
            label="%DRC เดือนล่าสุด"
            unit="%"
            value={
              latestOverall === null ? "-" : drcFormatter.format(latestOverall)
            }
          />
          <KpiTile
            hint="เทียบกับเดือนก่อนหน้า"
            label="เปลี่ยนแปลง"
            tone={
              latestOverall !== null &&
              previousOverall !== null &&
              latestOverall < previousOverall
                ? "danger"
                : "success"
            }
            unit="จุด"
            value={
              latestOverall === null || previousOverall === null
                ? "-"
                : signedFormatter.format(latestOverall - previousOverall)
            }
          />
          <KpiTile
            hint={highest?.factoryLabel}
            label={`สาขา %DRC สูงสุด · ${latestLabel}`}
            tone="success"
            unit="%"
            value={highest ? drcFormatter.format(highest.averageDrc) : "-"}
          />
          <KpiTile
            hint={lowest?.factoryLabel}
            label={`สาขา %DRC ต่ำสุด · ${latestLabel}`}
            tone="warning"
            unit="%"
            value={lowest ? drcFormatter.format(lowest.averageDrc) : "-"}
          />
        </KpiRow>

        <DrcBreakdownExplorer
          data={drcByVendor}
          description="%DRC เฉลี่ยถ่วงน้ำหนักของผู้ขาย Top 10 คลิกที่ผู้ขายเพื่อดู %DRC แยกตามประเภทยาง"
          selectHint="คลิกที่ผู้ขายในกราฟเพื่อดูรายละเอียดตามประเภทยาง"
          title="%DRC ผู้ขาย"
        />

        <DrcBreakdownExplorer
          data={drcByFactory}
          description="%DRC เฉลี่ยถ่วงน้ำหนักรายสาขา คลิกที่สาขาเพื่อดู %DRC แยกตามประเภทยาง"
          selectHint="คลิกที่สาขาในกราฟเพื่อดูรายละเอียดตามประเภทยาง"
          title="%DRC สาขา"
        />

        <DrcBreakdownExplorer
          breakdownLabel="%DRC เฉลี่ยแยกตามสาขา"
          data={drcByMaterial}
          description="%DRC เฉลี่ยถ่วงน้ำหนักรายประเภทยาง คลิกที่ประเภทยางเพื่อดู %DRC ของแต่ละสาขา"
          selectHint="คลิกที่ประเภทยางในกราฟเพื่อดู %DRC แยกตามสาขา"
          title="%DRC ประเภทยาง"
        />
      </DashboardFilterShell>
    </>
  );
}
