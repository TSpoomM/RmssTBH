import { AnalysisMetricService } from "@/src/core/services/analysis/metrics";
import { MaterialQueryService } from "@/src/core/services/dashboard/materialQuery";
import {
  parseAnalysisCanvas,
  parseAnalysisWidgets,
  widgetParamKey,
} from "@/src/lib/analysisQuery";
import { canvasTitle } from "@/src/core/domain/analysis/canvas";
import {
  parseFilterRecord,
  searchParamsToRecord,
} from "@/src/lib/dashboard/filter";
import { addCharts } from "@/src/lib/export/charts";
import { buildAnalysisWorkbook } from "@/src/lib/export/workbooks/analysis";
import { createReportContext } from "@/src/lib/export/workbooks/context";
import { getServerLanguage } from "@/src/lib/language/server";
import { logActivity } from "@/src/lib/activity";
import { limitCaller } from "@/src/lib/apiLimit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * The custom analysis page as an Excel report: the same query string as the
 * page (its filter and its widgets), such as
 * /api/analysis/export?factory=H7&w=volume-monthly.line.6.
 */
export async function GET(request: Request) {
  const limited = await limitCaller("export");

  if (limited) return limited;
  const params = searchParamsToRecord(new URL(request.url).searchParams);
  const filter = parseFilterRecord(params);
  const widgets = parseAnalysisWidgets(params[widgetParamKey]);

  try {
    const [language, options] = await Promise.all([
      getServerLanguage(),
      new MaterialQueryService().getFilterOptions(),
      logActivity("file.export", {
        target: "analysis",
        detail: canvasTitle(parseAnalysisCanvas(params).texts) ?? "",
      }),
    ]);
    const factoryLabels = new Map(
      options.factories.map((factory) => [factory.value, factory.label]),
    );
    const items = await AnalysisMetricService.loadWidgets(
      widgets,
      filter,
      language,
    );
    // Each table and chart where the export preview placed it.
    const canvas = parseAnalysisCanvas(params);
    const { workbook, charts } = buildAnalysisWorkbook(
      items,
      createReportContext(filter, language, factoryLabels),
      factoryLabels,
      canvasTitle(canvas.texts),
      canvas.texts,
    );
    const file = await addCharts(await workbook.xlsx.writeBuffer(), charts);

    return new Response(file as BodyInit, {
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="rmss-analysis-${new Date().toISOString().slice(0, 10)}.xlsx"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("Export of the analysis page failed", error);

    return Response.json({ error: "Export failed" }, { status: 500 });
  }
}
