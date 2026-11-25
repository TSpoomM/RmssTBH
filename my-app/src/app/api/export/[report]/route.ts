import type ExcelJS from "exceljs";
import type { ChartSpec } from "@/src/lib/export/charts";
import type { DashboardFilter } from "@/src/core/models/filter";

import { Readable } from "node:stream";

import { reportKeys, type ReportKey } from "@/src/core/models/report";
import { MaterialQueryService } from "@/src/core/services/dashboard/materialQuery";
import { IntakeReportService } from "@/src/core/services/report/intake";
import { LineExportService } from "@/src/core/services/report/lines";
import { QualityReportService } from "@/src/core/services/report/quality";
import { SourcingReportService } from "@/src/core/services/report/sourcing";
import { addCharts } from "@/src/lib/export/charts";
import { buildBranchWorkbook } from "@/src/lib/export/reports/branches";
import {
  createReportContext,
  type ReportContext,
} from "@/src/lib/export/reports/context";
import { buildDrcWorkbook } from "@/src/lib/export/reports/drc";
import { buildIntakeWorkbook } from "@/src/lib/export/reports/intake";
import { streamLinesWorkbook } from "@/src/lib/export/reports/lines";
import { buildQualityWorkbook } from "@/src/lib/export/reports/quality";
import { buildSourcingWorkbook } from "@/src/lib/export/reports/sourcing";
import {
  parseFilterRecord,
  searchParamsToRecord,
} from "@/src/lib/dashboard/filter";
import { getServerLanguage } from "@/src/lib/language/server";
import { logActivity } from "@/src/lib/activity";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Built = { workbook: ExcelJS.Workbook; charts: ChartSpec[] };

// The reports that compare years leave out the filter's dates.
const allYearReports: ReportKey[] = ["intake", "branches"];

const builders: Record<
  Exclude<ReportKey, "lines">,
  (filter: DashboardFilter, context: ReportContext) => Promise<Built>
> = {
  intake: async (filter, context) =>
    buildIntakeWorkbook(
      await new IntakeReportService(filter).getIntake(),
      context,
    ),
  branches: async (filter, context) =>
    buildBranchWorkbook(
      await new IntakeReportService(filter).getBranches(),
      context,
    ),
  sourcing: async (filter, context) =>
    buildSourcingWorkbook(
      await new SourcingReportService(filter).getSourcing(),
      context,
    ),
  drc: async (filter, context) =>
    buildDrcWorkbook(
      await new SourcingReportService(filter).getMonthlyDrc(),
      context,
    ),
  quality: async (filter, context) =>
    buildQualityWorkbook(
      await new QualityReportService(filter).getQuality(),
      context,
    ),
};

const fileName = (report: ReportKey) =>
  `rmss-${report}-${new Date().toISOString().slice(0, 10)}.xlsx`;

const headers = (report: ReportKey) => ({
  "Content-Type":
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "Content-Disposition": `attachment; filename="${fileName(report)}"`,
  "Cache-Control": "no-store",
});

/**
 * One Excel report for the dashboard filter in the query string, such as
 * /api/export/sourcing?factory=H7&from=2025-01-01.
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ report: string }> },
) {
  const { report } = await params;

  if (!reportKeys.includes(report as ReportKey))
    return Response.json({ error: "Unknown report" }, { status: 404 });
  const key = report as ReportKey;
  const filter = parseFilterRecord(
    searchParamsToRecord(new URL(request.url).searchParams),
  );

  try {
    const [language, options] = await Promise.all([
      getServerLanguage(),
      new MaterialQueryService().getFilterOptions(),
      logActivity("file.export", {
        target: key,
        detail: new URL(request.url).search,
      }),
    ]);
    const context = createReportContext(
      filter,
      language,
      new Map(
        options.factories.map((factory) => [factory.value, factory.label]),
      ),
      allYearReports.includes(key),
    );

    if (key === "lines") {
      const stream = streamLinesWorkbook(
        new LineExportService(filter).lines(),
        context,
      );

      return new Response(Readable.toWeb(stream) as ReadableStream, {
        headers: headers(key),
      });
    }
    const { workbook, charts } = await builders[key](filter, context);
    const file = await addCharts(await workbook.xlsx.writeBuffer(), charts);

    return new Response(file as BodyInit, { headers: headers(key) });
  } catch (error) {
    console.error(`Export of ${key} failed`, error);

    return Response.json({ error: "Export failed" }, { status: 500 });
  }
}
