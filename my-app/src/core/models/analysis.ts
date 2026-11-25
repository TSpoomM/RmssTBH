import type { IntakeReport, SourcingReport } from "@/src/core/models/report";
import type { AnalysisQuery } from "@/src/core/domain/analysis/builder";

/** What a chart measures; "report" is a part of one of the Excel reports. */
export type AnalysisMeasure =
  | "volume"
  | "drc"
  | "dependency"
  | "coverage"
  | "testAverage"
  | "vendorCount"
  | "lineCount"
  | "report";

/** What a chart compares the measure by. */
export type AnalysisDimension =
  | "month"
  | "factory"
  | "material"
  | "region"
  | "province"
  | "district"
  | "vendor"
  | "test"
  // The parts of the reports, drawn as the reports' dashboards draw them.
  | "intakeChart"
  | "intakeHistory"
  | "intakeTypes"
  | "intakeWeeks"
  | "sourcingSummary"
  | "sourcingRegions"
  | "sourcingSuppliers"
  | "sourcingProvinces";

/**
 * "series" is one value per period per entity; "ranking" is one value per
 * entity; "report" is a part of an Excel report, with that report's data.
 */
export type AnalysisMetricKind = "series" | "ranking" | "report";

export type AnalysisChartType =
  | "line"
  | "column"
  | "bar"
  | "pie"
  | "table"
  | "kpi"
  | "map"
  | "report"
  // Bars of one value with a second value as a line on its own axis.
  | "combo"
  // Drawn by the free chart (see components/pages/analysis/freeChartRenderer):
  // any data, the way a spreadsheet draws a range.
  | "area"
  | "stacked"
  | "percent"
  | "donut"
  | "scatter";

export type AnalysisAggregate = "sum" | "avg" | "latest";

export type AnalysisMetricUnit = "ton" | "percent" | "none";

/**
 * What a series' lines are split by. "year" draws one line per year over the
 * months (or quarters) of a year, to compare the same month year on year.
 */
export type AnalysisSplit = "factory" | "material" | "test" | "total" | "year";

export type AnalysisMetricId =
  // A chart put together in the editor; its query is on the widget.
  | "custom"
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
  | "test-average"
  | "report-intake-chart"
  | "report-intake-history"
  | "report-intake-types"
  | "report-intake-weeks"
  | "report-sourcing-summary"
  | "report-sourcing-regions"
  | "report-sourcing-suppliers"
  | "report-sourcing-provinces";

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
  /** What a custom chart was put together from. */
  query?: AnalysisQuery;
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
  series: {
    name: string;
    data: (number | null)[];
    /** A second value's unit, where it differs from the metric's. */
    unit?: AnalysisMetricUnit;
    /** Whether the value adds up (tons do; an average or a count of days does not). */
    additive?: boolean;
    /** On the right axis. */
    right?: boolean;
    /** Drawn as bars or a line, in a chart of several values. */
    kind?: "column" | "line";
  }[];
};

export type AnalysisRankingDataset = AnalysisDatasetBase & {
  kind: "ranking";
  /** `code` is the item's area on the source map, where it is one. */
  items: { name: string; value: number; code?: string }[];
};

/** A report's data, for a part of that report. */
export type AnalysisReportDataset = AnalysisDatasetBase & {
  kind: "report";
  report:
    | { type: "intake"; data: IntakeReport }
    | { type: "sourcing"; data: SourcingReport };
};

export type AnalysisDataset =
  | AnalysisSeriesDataset
  | AnalysisRankingDataset
  | AnalysisReportDataset;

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
  /**
   * Only the current year (the latest year with data), within the page's
   * dates; it moves on with the data, as the reports' "this year" does.
   */
  currentYear?: boolean;
  /**
   * Only the latest so many months, counted back from the month of the
   * latest data (6: that month and the five before it).
   */
  lastMonths?: number;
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
  /** What a custom chart (metric "custom") is put together from. */
  query?: AnalysisQuery;
  chartType: AnalysisChartType;
  span: AnalysisWidgetSpan;
  settings: AnalysisWidgetSettings;
  /** Where it sits on the canvas; laid out automatically while unset. */
  frame?: AnalysisFrame;
  /** Where its table and chart go on the Excel sheet; laid out while unset. */
  sheet?: AnalysisSheetPlace;
};

/** A box on the Excel sheet, in cells: 1-based column and row, and size. */
export type AnalysisSheetBox = {
  col: number;
  row: number;
  w: number;
  h: number;
};

/**
 * Where a widget is written on the Excel sheet: its table's top-left cell
 * (its size comes from its data), and its chart's box where it has one.
 */
export type AnalysisSheetPlace = {
  table: { col: number; row: number };
  chart?: AnalysisSheetBox;
};

/**
 * A box on a 16:9 canvas page (1280 × 720 pixels), in steps of 10 pixels:
 * a page is 128 steps across and 72 down. Pages count from 0.
 */
export type AnalysisFrame = {
  page: number;
  x: number;
  y: number;
  w: number;
  h: number;
};

export type AnalysisTextStyle = "title" | "heading" | "body" | "note";

export type AnalysisTextAlign = "left" | "center" | "right";

/** Words placed on the canvas: a title, a heading, a paragraph or a note. */
export type AnalysisTextBox = {
  frame: AnalysisFrame;
  text: string;
  style: AnalysisTextStyle;
  align: AnalysisTextAlign;
};

/** The look of every page: its background, cards and title colours. */
export type AnalysisCanvasTheme = "forest" | "clean" | "ocean";

/** The canvas around the charts: its pages, look and words. */
export type AnalysisCanvasModel = {
  /** Pages, at least as many as the elements on them need. */
  pages: number;
  theme: AnalysisCanvasTheme;
  texts: AnalysisTextBox[];
};

export type AnalysisWidgetView = {
  widget: AnalysisWidgetModel;
  dataset: AnalysisDataset | null;
};

/** Who sees a report template: everyone, or only the one who made it. */
export type AnalysisViewScope = "shared" | "personal";

export type AnalysisViewModel = {
  /**
   * The saved row's id; negative for a built-in report template no one has
   * edited yet (it is not in the table until then).
   */
  id: number;
  name: string;
  /** Its charts and layout; a built-in's carries no filter of its own. */
  query: string;
  scope: AnalysisViewScope;
  /** The built-in report template it is, as shipped or edited. */
  templateId?: string;
  /** Who made it, by name; null for a built-in, or a maker not known. */
  createdBy: string | null;
  /** Whether the viewer made it. */
  isMine: boolean;
  /**
   * Whether the viewer may save over, rename or delete it: only its maker
   * may, and no one a built-in. Others save a copy of their own.
   */
  canEdit: boolean;
  updatedAt: string;
};

export type AnalysisPresetId =
  | "purchasing-overview"
  | "year-compare"
  | "quality-overview"
  | "vendor-overview"
  | "area-overview"
  | "report-intake"
  | "report-sourcing"
  | "report-branches"
  | "report-drc"
  | "report-quality";

/** A preset widget; settings not given use the metric's defaults. */
export type AnalysisPresetWidget = {
  metricId: AnalysisMetricId;
  query?: AnalysisQuery;
  chartType: AnalysisChartType;
  span: AnalysisWidgetSpan;
  settings?: Partial<AnalysisWidgetSettings>;
};

export type AnalysisPresetModel = {
  id: AnalysisPresetId;
  widgets: AnalysisPresetWidget[];
};
