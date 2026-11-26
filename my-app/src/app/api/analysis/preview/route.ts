import { AnalysisMetricService } from "@/src/core/services/analysis/metrics";
import { parseAnalysisWidgets, widgetParamKey } from "@/src/lib/analysisQuery";
import {
  parseFilterRecord,
  searchParamsToRecord,
} from "@/src/lib/dashboard/filter";
import { getServerLanguage } from "@/src/lib/language/server";
import { limitCaller } from "@/src/lib/apiLimit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * The data of the one chart being set up in the editor, under the page's
 * filter, so the editor can show it before it is added:
 * /api/analysis/preview?factory=H7&w=custom.line.2.q=tons~~month~.
 */
export async function GET(request: Request) {
  const limited = await limitCaller("preview");

  if (limited) return limited;
  const params = searchParamsToRecord(new URL(request.url).searchParams);
  const [widget] = parseAnalysisWidgets(params[widgetParamKey]);

  if (!widget) {
    return Response.json({ error: "No chart" }, { status: 400 });
  }
  try {
    const [item] = await AnalysisMetricService.loadWidgets(
      [widget],
      parseFilterRecord(params),
      await getServerLanguage(),
    );

    return Response.json(
      { dataset: item?.dataset ?? null },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error("Analysis preview failed", error);

    return Response.json({ error: "Preview failed" }, { status: 500 });
  }
}
