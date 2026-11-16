/** What a chart measures. */
export type AnalysisMeasure =
  | "volume"
  | "drc"
  | "dependency"
  | "coverage"
  | "testAverage";

/** What a chart compares the measure by. */
export type AnalysisDimension =
  | "month"
  | "factory"
  | "material"
  | "region"
  | "province"
  | "district"
  | "vendor"
  | "test";

/** "series" is one value per period per entity; "ranking" is one value per entity. */
export type AnalysisMetricKind = "series" | "ranking";

export type AnalysisChartType =
  | "line"
  | "column"
  | "bar"
  | "pie"
  | "table"
  | "kpi";

export type AnalysisAggregate = "sum" | "avg" | "latest";

export type AnalysisMetricUnit = "ton" | "percent" | "none";

/**
 * What a series' lines are split by. "year" draws one line per year over the
 * months (or quarters) of a year, to compare the same month year on year.
 */
export type AnalysisSplit = "factory" | "material" | "test" | "total" | "year";

export type AnalysisMetricId =
  | "volume-monthly"
  | "volume-by-factory"
  | "volume-by-material"
  | "volume-by-region"
  | "volume-by-province"
  | "volume-by-district"
  | "volume-by-vendor"
  | "drc-monthly"
  | "drc-by-factory"
  | "drc-by-material"
  | "drc-by-region"
  | "drc-by-province"
  | "drc-by-district"
  | "drc-by-vendor"
  | "vendor-dependency-monthly"
  | "vendor-dependency"
  | "test-coverage-monthly"
  | "test-coverage"
  | "test-coverage-by-factory"
  | "test-coverage-by-vendor"
  | "test-average";

export type AnalysisMetricModel = {
  id: AnalysisMetricId;
  measure: AnalysisMeasure;
  dimension: AnalysisDimension;
  kind: AnalysisMetricKind;
  /**
   * Whether values may be added up. Volumes may (so they stack and work in a
   * pie); averages and shares may not, so those chart types are not offered.
   */
  additive: boolean;
  /** How the headline number is summarised by default. */
  aggregate: AnalysisAggregate;
  decimals: number;
  unit: AnalysisMetricUnit;
  /** Ways a series can split its lines; first is default. */
  splits?: AnalysisSplit[];
  /** Overrides the chart types derived from `kind`/`additive`; first is default. */
  charts?: AnalysisChartType[];
};

type AnalysisDatasetBase = {
  /**
   * The metric's single headline number, aggregated the way the widget asks
   * for. Computed where the source rows (and their volume weights) are still
   * available, because the plotted values alone cannot be re-aggregated
   * correctly: they are already weighted averages, and rankings are truncated.
   */
  summary: number | null;
  /** Entities behind the metric, counted before any ranking cut-off. */
  entityCount: number;
};

export type AnalysisSeriesDataset = AnalysisDatasetBase & {
  kind: "series";
  categories: string[];
  series: { name: string; data: (number | null)[] }[];
};

export type AnalysisRankingDataset = AnalysisDatasetBase & {
  kind: "ranking";
  items: { name: string; value: number }[];
};

export type AnalysisDataset = AnalysisSeriesDataset | AnalysisRankingDataset;

/** Sixths of the row a widget takes on wide screens. */
export type AnalysisWidgetSpan = 2 | 3 | 4 | 6;

export type AnalysisWidgetHeight = "sm" | "md" | "lg";

export type AnalysisSortOrder = "desc" | "asc" | "name";

export type AnalysisPeriod = "month" | "quarter" | "year";

/** How a series' headline number is summarised. */
export type AnalysisSummaryMode = "latest" | "average" | "total";

/**
 * Narrows this widget only. A field that is set replaces the page filter's
 * field of the same name; unset fields follow the page.
 */
export type AnalysisWidgetFilter = {
  factoryCodes?: string[];
  materialDescriptions?: string[];
  fromDate?: string;
  toDate?: string;
};

export type AnalysisWidgetSettings = {
  /** Custom title; the metric's own label when unset. */
  title?: string;
  /** How many items (rankings) or lines (series) to show. */
  limit: number;
  sort: AnalysisSortOrder;
  period: AnalysisPeriod;
  split: AnalysisSplit;
  summary: AnalysisSummaryMode;
  dataLabels: boolean;
  averageLine: boolean;
  target?: number;
  height: AnalysisWidgetHeight;
  filter: AnalysisWidgetFilter;
};

export type AnalysisWidgetModel = {
  metricId: AnalysisMetricId;
  chartType: AnalysisChartType;
  span: AnalysisWidgetSpan;
  settings: AnalysisWidgetSettings;
};

export type AnalysisWidgetView = {
  widget: AnalysisWidgetModel;
  dataset: AnalysisDataset | null;
};

export type AnalysisViewModel = {
  id: number;
  name: string;
  query: string;
  updatedAt: string;
};

export type AnalysisPresetId =
  | "purchasing-overview"
  | "year-compare"
  | "quality-overview"
  | "vendor-overview"
  | "area-overview";

/** A preset widget; settings not given use the metric's defaults. */
export type AnalysisPresetWidget = {
  metricId: AnalysisMetricId;
  chartType: AnalysisChartType;
  span: AnalysisWidgetSpan;
  settings?: Partial<AnalysisWidgetSettings>;
};

export type AnalysisPresetModel = {
  id: AnalysisPresetId;
  widgets: AnalysisPresetWidget[];
};
