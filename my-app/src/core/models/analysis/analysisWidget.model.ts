import type {
  AnalysisChartType,
  AnalysisMetricId,
  AnalysisSplit,
} from "./analysisMetric.model";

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
