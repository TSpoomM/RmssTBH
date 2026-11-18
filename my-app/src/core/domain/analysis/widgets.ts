import type {
  AnalysisMetricModel,
  AnalysisSeriesDataset,
  AnalysisSplit,
} from "@/src/core/models/analysis";
import type {
  AnalysisPresetWidget,
  AnalysisWidgetFilter,
  AnalysisWidgetModel,
  AnalysisWidgetSettings,
  AnalysisWidgetSpan,
} from "@/src/core/models/analysis";
import type { DashboardFilter } from "@/src/core/models/filter";

import {
  getAnalysisMetric,
  getDefaultChartType,
  getMetricChartTypes,
} from "@/src/core/domain/analysis/metrics";
import {
  customMetricId,
  fitQuery,
  queryToMetric,
  type AnalysisQuery,
} from "@/src/core/domain/analysis/builder";

// What an analysis widget can be set to, and how a widget is made from a
// metric: its defaults, the settings a metric supports, and which widgets
// share data. How widgets are written into the URL is in lib/analysisQuery.

export const maxAnalysisWidgets = 12;
export const analysisLimitOptions = [5, 10, 20, 50] as const;
export const analysisSpanOptions: AnalysisWidgetSpan[] = [2, 3, 4, 6];
export const maxAnalysisTitleLength = 80;

export const getMetricSplits = (metric: AnalysisMetricModel): AnalysisSplit[] =>
  metric.splits ?? [];

export const defaultWidgetSettings = (
  metric: AnalysisMetricModel,
): AnalysisWidgetSettings => ({
  limit: 10,
  sort: "desc",
  period: "month",
  split: getMetricSplits(metric)[0] ?? "factory",
  summary:
    metric.aggregate === "sum"
      ? "total"
      : metric.aggregate === "latest"
        ? "latest"
        : "average",
  dataLabels: metric.kind === "ranking",
  averageLine: false,
  height: "md",
  filter: {},
});

/**
 * Keeps only the settings a metric supports, so switching a widget to another
 * metric never carries over a split or summary that metric cannot show.
 */
export const fitWidgetSettings = (
  metric: AnalysisMetricModel,
  settings: Partial<AnalysisWidgetSettings>,
): AnalysisWidgetSettings => {
  const defaults = defaultWidgetSettings(metric);
  const merged = { ...defaults, ...settings, filter: { ...settings.filter } };

  if (!getMetricSplits(metric).includes(merged.split)) {
    merged.split = defaults.split;
  }

  if (merged.summary === "total" && !metric.additive) {
    merged.summary = defaults.summary;
  }

  // Years compared over the months or quarters of a year; by whole years
  // each line would be a single point.
  if (merged.split === "year" && merged.period === "year") {
    merged.period = "month";
  }

  return merged;
};

export const defaultWidgetSpan = (
  metric: AnalysisMetricModel,
): AnalysisWidgetSpan => (metric.kind === "series" ? 6 : 3);

/**
 * The metric a widget draws: the catalog's, or the one a custom widget's
 * query stands for.
 */
export const resolveWidgetMetric = (
  widget: Pick<AnalysisWidgetModel, "metricId" | "query">,
): AnalysisMetricModel | undefined =>
  widget.metricId === customMetricId
    ? widget.query && queryToMetric(widget.query)
    : getAnalysisMetric(widget.metricId);

export const createAnalysisWidget = (
  metricId: string,
  overrides: Partial<Omit<AnalysisWidgetModel, "metricId">> = {},
): AnalysisWidgetModel | null => {
  const query: AnalysisQuery | undefined =
    metricId === customMetricId && overrides.query
      ? fitQuery(overrides.query)
      : undefined;
  const metric =
    metricId === customMetricId
      ? query && queryToMetric(query)
      : getAnalysisMetric(metricId);

  if (!metric) {
    return null;
  }

  const chartType =
    overrides.chartType &&
    getMetricChartTypes(metric).includes(overrides.chartType)
      ? overrides.chartType
      : getDefaultChartType(metric);

  return {
    metricId: metric.id,
    ...(query ? { query } : {}),
    chartType,
    span: overrides.span ?? defaultWidgetSpan(metric),
    settings: fitWidgetSettings(metric, overrides.settings ?? {}),
  };
};

export const presetToWidgets = (widgets: AnalysisPresetWidget[]) =>
  widgets
    .map((widget) =>
      createAnalysisWidget(widget.metricId, {
        query: widget.query,
        chartType: widget.chartType,
        span: widget.span,
        settings: widget.settings as AnalysisWidgetSettings | undefined,
      }),
    )
    .filter((widget): widget is AnalysisWidgetModel => widget !== null);

/**
 * Identifies the data a widget needs: two widgets with the same key share one
 * dataset, and changing only how a widget looks never reloads it.
 */
export const getWidgetDataKey = ({
  metricId,
  query,
  settings,
}: AnalysisWidgetModel) =>
  JSON.stringify([
    metricId,
    query ?? null,
    settings.limit,
    settings.sort,
    settings.period,
    settings.split,
    settings.summary,
    settings.filter,
  ]);

/** The page filter with the widget's own filter fields laid over it. */
export const mergeWidgetFilter = (
  pageFilter: DashboardFilter,
  widgetFilter: AnalysisWidgetFilter,
): DashboardFilter => {
  const merged = { ...pageFilter };

  (Object.keys(widgetFilter) as (keyof AnalysisWidgetFilter)[]).forEach(
    (key) => {
      const value = widgetFilter[key];

      if (Array.isArray(value) ? value.length : value) {
        Object.assign(merged, { [key]: value });
      }
    },
  );

  return merged;
};

/**
 * Whether a series' columns stack: several lines of a value that adds up,
 * unless they are years side by side.
 */
export const isStacked = (
  widget: AnalysisWidgetModel,
  metric: AnalysisMetricModel,
  dataset: AnalysisSeriesDataset,
) =>
  dataset.series.length > 1 &&
  metric.additive &&
  (widget.query
    ? widget.query.split !== "year"
    : widget.settings.split !== "year");
