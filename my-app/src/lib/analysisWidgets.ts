import type {
  AnalysisChartType,
  AnalysisMetricModel,
  AnalysisSplit,
} from "@/src/core/models/analysis/analysisMetric.model";
import type {
  AnalysisPresetWidget,
  AnalysisWidgetFilter,
  AnalysisWidgetModel,
  AnalysisWidgetSettings,
  AnalysisWidgetSpan,
} from "@/src/core/models/analysis/analysisWidget.model";
import type { DashboardFilter } from "@/src/core/models/dashboard/dashboardFilter.model";

import {
  getAnalysisMetric,
  getDefaultChartType,
  getMetricChartTypes,
} from "@/src/core/domain/analysisMetrics";
import {
  buildFilterQuery,
  maxFilterValues,
  parseFilterRecord,
  searchParamsToRecord,
} from "@/src/lib/dashboardFilter";

export const widgetParamKey = "w";
export const maxAnalysisWidgets = 12;
export const analysisLimitOptions = [5, 10, 20, 50] as const;
export const analysisSpanOptions: AnalysisWidgetSpan[] = [2, 3, 4, 6];
export const maxAnalysisTitleLength = 80;

const sortOrders = ["desc", "asc", "name"] as const;
const periods = ["month", "quarter", "year"] as const;
const summaries = ["latest", "average", "total"] as const;
const heights = ["sm", "md", "lg"] as const;
const datePattern = /^\d{4}-\d{2}-\d{2}$/;

const pick = <T extends string>(
  options: readonly T[],
  value: string | undefined,
) => options.find((option) => option === value);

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

export const createAnalysisWidget = (
  metricId: string,
  overrides: Partial<Omit<AnalysisWidgetModel, "metricId">> = {},
): AnalysisWidgetModel | null => {
  const metric = getAnalysisMetric(metricId);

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
    chartType,
    span: overrides.span ?? defaultWidgetSpan(metric),
    settings: fitWidgetSettings(metric, overrides.settings ?? {}),
  };
};

export const presetToWidgets = (widgets: AnalysisPresetWidget[]) =>
  widgets
    .map((widget) =>
      createAnalysisWidget(widget.metricId, {
        chartType: widget.chartType,
        span: widget.span,
        settings: widget.settings as AnalysisWidgetSettings | undefined,
      }),
    )
    .filter((widget): widget is AnalysisWidgetModel => widget !== null);

/**
 * `metricId.chartType.span[.settings]`, e.g. `drc-monthly.line.2.p=quarter;g=total`.
 * Only settings that differ from the metric's defaults are written, so a plain
 * widget stays as short as before. Values are percent-encoded, so `;`, `=` and
 * `|` inside a title or material name cannot break the format.
 */
const widgetPartSeparator = ".";

const serializeSpan = (span: AnalysisWidgetSpan) =>
  span === 3 ? "1" : span === 6 ? "2" : `s${span}`;

const parseSpan = (value: string | undefined): AnalysisWidgetSpan => {
  // "1" and "2" are the half and full widths of the original two-column grid.
  if (value === "2") return 6;
  const sixths = Number(value?.startsWith("s") ? value.slice(1) : NaN);

  return analysisSpanOptions.find((span) => span === sixths) ?? 3;
};

const encodeList = (values: string[]) =>
  values.map(encodeURIComponent).join("|");
const decodeList = (value: string) =>
  value
    .split("|")
    .map((entry) => {
      try {
        return decodeURIComponent(entry).trim();
      } catch {
        return "";
      }
    })
    .filter(Boolean)
    .slice(0, maxFilterValues);

const serializeSettings = (
  metric: AnalysisMetricModel,
  settings: AnalysisWidgetSettings,
) => {
  const defaults = defaultWidgetSettings(metric);
  const { filter } = settings;
  const entries: [string, string | undefined][] = [
    ["n", settings.title ? encodeURIComponent(settings.title) : undefined],
    [
      "l",
      settings.limit !== defaults.limit ? String(settings.limit) : undefined,
    ],
    ["s", settings.sort !== defaults.sort ? settings.sort : undefined],
    ["p", settings.period !== defaults.period ? settings.period : undefined],
    ["g", settings.split !== defaults.split ? settings.split : undefined],
    ["k", settings.summary !== defaults.summary ? settings.summary : undefined],
    [
      "d",
      settings.dataLabels !== defaults.dataLabels
        ? settings.dataLabels
          ? "1"
          : "0"
        : undefined,
    ],
    ["a", settings.averageLine ? "1" : undefined],
    ["t", settings.target !== undefined ? String(settings.target) : undefined],
    ["h", settings.height !== defaults.height ? settings.height : undefined],
    [
      "f",
      filter.factoryCodes?.length ? encodeList(filter.factoryCodes) : undefined,
    ],
    [
      "m",
      filter.materialDescriptions?.length
        ? encodeList(filter.materialDescriptions)
        : undefined,
    ],
    ["from", filter.fromDate],
    ["to", filter.toDate],
  ];

  return entries
    .filter((entry): entry is [string, string] => entry[1] !== undefined)
    .map(([key, value]) => `${key}=${value}`)
    .join(";");
};

const parseSettings = (
  metric: AnalysisMetricModel,
  value: string,
): AnalysisWidgetSettings => {
  const raw = new Map(
    value
      .split(";")
      .map((entry) => {
        const index = entry.indexOf("=");

        return index > 0
          ? ([entry.slice(0, index), entry.slice(index + 1)] as const)
          : null;
      })
      .filter((entry): entry is readonly [string, string] => entry !== null),
  );
  const decode = (text: string | undefined) => {
    try {
      return text ? decodeURIComponent(text).trim() : undefined;
    } catch {
      return undefined;
    }
  };
  const limit = Number(raw.get("l"));
  const target = Number(raw.get("t"));
  const date = (text: string | undefined) =>
    text && datePattern.test(text) ? text : undefined;
  const filter: AnalysisWidgetFilter = {};
  const factoryCodes = raw.has("f") ? decodeList(raw.get("f")!) : [];
  const materials = raw.has("m") ? decodeList(raw.get("m")!) : [];

  if (factoryCodes.length) filter.factoryCodes = factoryCodes;
  if (materials.length) filter.materialDescriptions = materials;
  if (date(raw.get("from"))) filter.fromDate = raw.get("from");
  if (date(raw.get("to"))) filter.toDate = raw.get("to");

  return fitWidgetSettings(metric, {
    title: decode(raw.get("n"))?.slice(0, maxAnalysisTitleLength) || undefined,
    ...(analysisLimitOptions.some((option) => option === limit)
      ? { limit }
      : {}),
    ...(pick(sortOrders, raw.get("s"))
      ? { sort: pick(sortOrders, raw.get("s")) }
      : {}),
    ...(pick(periods, raw.get("p"))
      ? { period: pick(periods, raw.get("p")) }
      : {}),
    ...(raw.has("g") ? { split: raw.get("g") as AnalysisSplit } : {}),
    ...(pick(summaries, raw.get("k"))
      ? { summary: pick(summaries, raw.get("k")) }
      : {}),
    ...(raw.has("d") ? { dataLabels: raw.get("d") === "1" } : {}),
    averageLine: raw.get("a") === "1",
    target: raw.has("t") && Number.isFinite(target) ? target : undefined,
    ...(pick(heights, raw.get("h"))
      ? { height: pick(heights, raw.get("h")) }
      : {}),
    filter,
  });
};

export const serializeAnalysisWidget = (widget: AnalysisWidgetModel) => {
  const metric = getAnalysisMetric(widget.metricId);
  const settings = metric ? serializeSettings(metric, widget.settings) : "";

  return [
    widget.metricId,
    widget.chartType,
    serializeSpan(widget.span),
    settings,
  ]
    .filter(Boolean)
    .join(widgetPartSeparator);
};

const parseAnalysisWidget = (value: string): AnalysisWidgetModel | null => {
  const [metricId, chartType, span, ...rest] = value.split(widgetPartSeparator);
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
    span: parseSpan(span),
    settings: parseSettings(metric, rest.join(widgetPartSeparator)),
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

/**
 * Identifies the data a widget needs: two widgets with the same key share one
 * dataset, and changing only how a widget looks never reloads it.
 */
export const getWidgetDataKey = ({ metricId, settings }: AnalysisWidgetModel) =>
  JSON.stringify([
    metricId,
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
    new URLSearchParams(
      filterQuery.startsWith("?") ? filterQuery.slice(1) : "",
    ),
  );
};
