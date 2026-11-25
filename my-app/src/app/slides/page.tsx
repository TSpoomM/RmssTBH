import type { AnalysisWidgetModel } from "@/src/core/models/analysis";

import { SlideDeck } from "@/src/components/pages/report/slideDeck";
import { analysisReportTemplates } from "@/src/core/domain/analysis/presets";
import { presetToWidgets } from "@/src/core/domain/analysis/widgets";
import { reportKeys, type ReportKey } from "@/src/core/models/report";
import { AnalysisMetricService } from "@/src/core/services/analysis/metrics";
import { AnalysisViewService } from "@/src/core/services/analysis/views";
import { MaterialQueryService } from "@/src/core/services/dashboard/materialQuery";
import { getDictionary } from "@/src/i18n/dictionary";
import {
  parseAnalysisCanvas,
  parseAnalysisWidgets,
  widgetParamKey,
} from "@/src/lib/analysisQuery";
import { searchParamsToRecord } from "@/src/lib/dashboard/filter";
import { canvasTitle } from "@/src/core/domain/analysis/canvas";
import {
  parseFilterRecord,
  type DashboardSearchParams,
} from "@/src/lib/dashboard/filter";
import { describeFilter } from "@/src/lib/export/reports/context";
import { getServerLanguage } from "@/src/lib/language/server";
import { readViewOwner } from "@/src/lib/viewOwner";

export const dynamic = "force-dynamic";

// Reports comparing years ignore the date range, as on the reports page.
const allYearReports: ReportKey[] = ["intake", "branches"];

const readParam = (value: string | string[] | undefined) =>
  Array.isArray(value) ? value[0] : value;

/**
 * A report as 16:9 slides, to save as a PDF for PowerPoint. It takes the
 * reports page's preview ("?preview=std:sourcing" or "?preview=view:3") or
 * the analysis page's own query (its widgets, "w"), each with the
 * dashboard filter; "print=1" opens the print window once drawn, and
 * "images=1" downloads the slides as 16:9 images; "layout=board" puts
 * every chart on one 16:9 frame, like a screenshot of the report.
 */
export default async function SlidesPage({
  searchParams,
}: {
  searchParams: DashboardSearchParams;
}) {
  const params = await searchParams;
  const filter = parseFilterRecord(params);
  const [language, owner] = await Promise.all([
    getServerLanguage(),
    readViewOwner(),
  ]);
  const [views, options] = await Promise.all([
    new AnalysisViewService().listOrNone(owner, language),
    new MaterialQueryService().getFilterOptions().catch(() => null),
  ]);
  const t = getDictionary(language).pages.reports;
  const preview = readParam(params.preview);
  let name = readParam(params.title)?.trim() || t.slides.analysisTitle;
  let widgets: AnalysisWidgetModel[] = [];
  let ignoreDates = false;
  // The analysis page's canvas, from its own query or a saved view's.
  let canvas = parseAnalysisCanvas(params);

  if (preview) {
    const [kind, id] = preview.split(":");
    const view =
      kind === "view" ? views.find((item) => String(item.id) === id) : null;
    const standard =
      kind === "std" && reportKeys.includes(id as ReportKey)
        ? (id as ReportKey)
        : null;
    const template = standard
      ? analysisReportTemplates.find((item) => item.id === `report-${standard}`)
      : undefined;

    if (view) {
      const viewParams = new URLSearchParams(view.query.replace(/^\?/, ""));

      name = view.name;
      widgets = parseAnalysisWidgets(viewParams.getAll(widgetParamKey));
      canvas = parseAnalysisCanvas(searchParamsToRecord(viewParams));
    } else if (standard && template) {
      name = t.reports[standard].title;
      widgets = presetToWidgets(template.widgets);
      ignoreDates = allYearReports.includes(standard);
    }
  } else {
    widgets = parseAnalysisWidgets(params[widgetParamKey]);
  }

  // Reports comparing years leave the date range out, as their own pages do.
  const items = await AnalysisMetricService.loadWidgets(
    widgets,
    ignoreDates
      ? { ...filter, fromDate: undefined, toDate: undefined }
      : filter,
    language,
  );
  const layout = readParam(params.layout);
  // A layout designed on the analysis page is drawn as designed: asked for
  // ("canvas"), or a saved view with one shown as one frame ("board").
  const isDesigned =
    canvas.texts.length > 0 || widgets.some((widget) => widget.frame);
  const useCanvas = layout === "canvas" || (layout === "board" && isDesigned);

  // Named after the canvas's own title, unless a name was given.
  if (useCanvas && !preview && !readParam(params.title)?.trim()) {
    name = canvasTitle(canvas.texts) ?? name;
  }
  const factoryLabels = new Map(
    (options?.factories ?? []).map((factory) => [factory.value, factory.label]),
  );
  const generatedAt = new Intl.DateTimeFormat(
    language === "th" ? "th-TH" : "en-GB",
    { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Bangkok" },
  ).format(new Date());

  return (
    <SlideDeck
      autoImages={readParam(params.images) === "1"}
      autoPrint={readParam(params.print) === "1"}
      board={layout === "board"}
      canvas={useCanvas ? canvas : undefined}
      filterText={describeFilter(
        filter,
        t.excel,
        language,
        factoryLabels,
        ignoreDates,
      )}
      generatedAt={generatedAt}
      items={items}
      language={language}
      name={name}
    />
  );
}
