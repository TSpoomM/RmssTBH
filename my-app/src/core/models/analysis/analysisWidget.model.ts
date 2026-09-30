import { getDictionary } from "@/src/i18n/dictionary";
import type { LanguageMode } from "@/src/lib/navigation";
import type { AnalysisChartType, AnalysisMetricId } from "./analysisMetric.model";

type AnalysisDatasetBase = {
  /**
   * The metric's single headline number, aggregated the way the metric asks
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

/** How many columns of the 2-column grid a widget takes on wide screens. */
export type AnalysisWidgetSpan = 1 | 2;

export type AnalysisWidgetModel = {
  metricId: AnalysisMetricId;
  chartType: AnalysisChartType;
  span: AnalysisWidgetSpan;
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
  | "quality-overview"
  | "vendor-overview";

export type AnalysisPresetModel = {
  id: AnalysisPresetId;
  widgets: AnalysisWidgetModel[];
};

/** Starting points offered on an empty workspace. */
export const analysisPresets: AnalysisPresetModel[] = [
  {
    id: "purchasing-overview",
    widgets: [
      { metricId: "volume-monthly", chartType: "line", span: 2 },
      { metricId: "volume-by-factory", chartType: "bar", span: 1 },
      { metricId: "volume-by-material", chartType: "pie", span: 1 },
    ],
  },
  {
    id: "quality-overview",
    widgets: [
      { metricId: "drc-monthly", chartType: "line", span: 2 },
      { metricId: "drc-by-factory", chartType: "bar", span: 1 },
      { metricId: "test-coverage", chartType: "bar", span: 1 },
    ],
  },
  {
    id: "vendor-overview",
    widgets: [
      { metricId: "volume-by-vendor", chartType: "bar", span: 1 },
      { metricId: "vendor-dependency", chartType: "bar", span: 1 },
      { metricId: "vendor-dependency-monthly", chartType: "line", span: 2 },
    ],
  },
];

export const getPresetLabel = (preset: AnalysisPresetModel, language: LanguageMode) =>
  getDictionary(language).analysis.presets[preset.id].label;

export const getPresetDescription = (
  preset: AnalysisPresetModel,
  language: LanguageMode,
) => getDictionary(language).analysis.presets[preset.id].description;
