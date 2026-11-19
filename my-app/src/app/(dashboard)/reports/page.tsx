import type { AnalysisWidgetModel } from "@/src/core/models/analysis";
import type {
  ReportPreview,
  ReportTemplateCard,
} from "@/src/components/report/pageView";

import { ReportsPageView } from "@/src/components/report/pageView";
import { getWidgetTitle } from "@/src/components/analysis/metricPresentation";
import { analysisReportTemplates } from "@/src/core/domain/analysis/presets";
import {
  presetToWidgets,
  resolveWidgetMetric,
} from "@/src/core/domain/analysis/widgets";
import { reportKeys, type ReportKey } from "@/src/core/models/report";
import { AnalysisMetricService } from "@/src/core/services/analysis/metrics";
import { AnalysisViewService } from "@/src/core/services/analysis/views";
import { getDictionary } from "@/src/i18n/dictionary";
import {
  buildAnalysisQuery,
  parseAnalysisWidgets,
  widgetParamKey,
} from "@/src/lib/analysisQuery";
import {
  buildFilterQuery,
  parseDashboardFilter,
  type DashboardSearchParams,
} from "@/src/lib/dashboard/filter";
import { getServerLanguage } from "@/src/lib/language/server";

export const dynamic = "force-dynamic";

/** The query parameter naming the report shown on the page. */
const previewParamKey = "preview";

// The standard reports with charts the page can show: each as the report
// template of the same contents. The raw lines have none.
const previewableReports = reportKeys.filter((key) =>
  analysisReportTemplates.some((template) => template.id === `report-${key}`),
);

// The Excel reports; each download carries the dashboard filter. Beside the
// standard reports are the report templates people built on the analysis
// page. Any of them can be looked at on the page first ("?preview=view:3"
// or "?preview=std:sourcing"), its charts under the page's filter.
export default async function ReportsPage({
  searchParams,
}: {
  searchParams: DashboardSearchParams;
}) {
  const params = await searchParams;
  const [language, filter, views] = await Promise.all([
    getServerLanguage(),
    parseDashboardFilter(searchParams),
    new AnalysisViewService().listOrNone(),
  ]);
  const t = getDictionary(language).pages.reports;
  const filterQuery = buildFilterQuery(filter);
  const filterParams = new URLSearchParams(filterQuery.replace(/^\?/, ""));
  const previewHref = (key: string) => {
    const query = new URLSearchParams(filterParams);

    query.set(previewParamKey, key);

    return `/reports?${query}`;
  };
  // The report as 16:9 slides, its print window opening once drawn.
  const slidesHref = (key: string) => {
    const query = new URLSearchParams(filterParams);

    query.set(previewParamKey, key);
    query.set("print", "1");

    return `/slides?${query}`;
  };
  const viewWidgets = (query: string) =>
    parseAnalysisWidgets(
      new URLSearchParams(query.replace(/^\?/, "")).getAll(widgetParamKey),
    );
  const titlesOf = (widgets: AnalysisWidgetModel[]) =>
    widgets.flatMap((widget) => {
      const metric = resolveWidgetMetric(widget);

      return metric ? [getWidgetTitle(widget, metric, language)] : [];
    });
  const templates: ReportTemplateCard[] = views.flatMap((view) => {
    const widgets = viewWidgets(view.query);

    if (!widgets.length) return [];
    // The template's charts under this page's filter, not the one it was
    // saved with.
    const query = buildAnalysisQuery(widgets, filterParams);

    return [
      {
        id: view.id,
        name: view.name,
        updatedAt: view.updatedAt,
        chartTitles: titlesOf(widgets),
        downloadHref: `/api/analysis/export${query}`,
        editHref: `/analysis${query}`,
        previewHref: previewHref(`view:${view.id}`),
      },
    ];
  });

  // The report being looked at, if any, with its charts' data.
  let preview: ReportPreview | null = null;
  const previewKey = params[previewParamKey];

  if (typeof previewKey === "string") {
    const [kind, id] = previewKey.split(":");
    const view =
      kind === "view" ? views.find((item) => String(item.id) === id) : null;
    const standard =
      kind === "std" && previewableReports.includes(id as ReportKey)
        ? (id as ReportKey)
        : null;
    const widgets = view
      ? viewWidgets(view.query)
      : standard
        ? presetToWidgets(
            analysisReportTemplates.find(
              (template) => template.id === `report-${standard}`,
            )!.widgets,
          )
        : [];

    if (widgets.length) {
      preview = {
        name: view?.name ?? t.reports[standard!].title,
        isStandard: !view,
        items: await AnalysisMetricService.loadWidgets(
          widgets,
          filter,
          language,
        ),
        downloadHref: view
          ? `/api/analysis/export${buildAnalysisQuery(widgets, filterParams)}`
          : `/api/export/${standard}${filterQuery}`,
        closeHref: `/reports${filterQuery}`,
        slidesHref: slidesHref(previewKey),
      };
    }
  }

  return (
    <ReportsPageView
      filterQuery={filterQuery}
      language={language}
      preview={preview}
      previewHrefs={Object.fromEntries(
        previewableReports.map((key) => [key, previewHref(`std:${key}`)]),
      )}
      templates={templates}
    />
  );
}
