import {
  getAnalysisMetric,
  getDefaultChartType,
  getMetricChartTypes,
} from "@/src/core/domain/analysisMetrics";
import type { AnalysisChartType } from "@/src/core/models/analysis/analysisMetric.model";
import type {
  AnalysisWidgetModel,
  AnalysisWidgetSpan,
} from "@/src/core/models/analysis/analysisWidget.model";
import {
  buildFilterQuery,
  parseFilterRecord,
  searchParamsToRecord,
} from "@/src/lib/dashboardFilter";

export const widgetParamKey = "w";
export const maxAnalysisWidgets = 8;

/**
 * `metricId.chartType.span`, e.g. `drc-monthly.line.2`. A dot survives
 * form-urlencoding untouched, so a shared or saved URL stays readable.
 */
const widgetPartSeparator = ".";

export const serializeAnalysisWidget = (widget: AnalysisWidgetModel) =>
  [widget.metricId, widget.chartType, widget.span].join(widgetPartSeparator);

const parseAnalysisWidget = (value: string): AnalysisWidgetModel | null => {
  const [metricId, chartType, span] = value.split(widgetPartSeparator);
  const metric = getAnalysisMetric(metricId ?? "");

  if (!metric) {
    return null;
  }

  const allowedCharts = getMetricChartTypes(metric);

  return {
    metricId: metric.id,
    chartType: allowedCharts.includes(chartType as AnalysisChartType)
      ? (chartType as AnalysisChartType)
      : getDefaultChartType(metric),
    span: span === "2" ? 2 : 1,
  };
};

export const parseAnalysisWidgets = (
  value: string | string[] | undefined,
): AnalysisWidgetModel[] => {
  const values = Array.isArray(value) ? value : value ? [value] : [];

  return values
    .map((entry) => parseAnalysisWidget(entry.trim()))
    .filter((widget): widget is AnalysisWidgetModel => widget !== null)
    .slice(0, maxAnalysisWidgets);
};

export const defaultWidgetSpan = (metricId: string): AnalysisWidgetSpan => {
  const metric = getAnalysisMetric(metricId);

  return metric?.kind === "series" ? 2 : 1;
};

export const createAnalysisWidget = (
  metricId: string,
): AnalysisWidgetModel | null => {
  const metric = getAnalysisMetric(metricId);

  if (!metric) {
    return null;
  }

  return {
    metricId: metric.id,
    chartType: getDefaultChartType(metric),
    span: defaultWidgetSpan(metric.id),
  };
};

// `baseParams` carries the active filter so widget edits keep it.
export const buildAnalysisQuery = (
  widgets: AnalysisWidgetModel[],
  baseParams?: URLSearchParams,
) => {
  const params = new URLSearchParams(baseParams);

  params.delete(widgetParamKey);
  widgets
    .slice(0, maxAnalysisWidgets)
    .forEach((widget) =>
      params.append(widgetParamKey, serializeAnalysisWidget(widget)),
    );

  const query = params.toString();

  return query ? `?${query}` : "";
};

// Rebuilds a query from only the params this page understands, so a saved view
// can never carry along anything else that ends up in the URL.
export const sanitizeAnalysisQuery = (search: string) => {
  const params = new URLSearchParams(
    search.startsWith("?") ? search.slice(1) : search,
  );
  const filter = parseFilterRecord(searchParamsToRecord(params));
  const widgets = parseAnalysisWidgets(params.getAll(widgetParamKey));
  const filterQuery = buildFilterQuery(filter);

  return buildAnalysisQuery(
    widgets,
    new URLSearchParams(filterQuery.startsWith("?") ? filterQuery.slice(1) : ""),
  );
};
