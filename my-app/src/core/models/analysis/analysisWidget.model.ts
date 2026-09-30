import type { AnalysisChartType } from "./analysisMetric.model";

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
  metricId: string;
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

export type AnalysisPresetModel = {
  id: string;
  label: string;
  description: string;
  widgets: AnalysisWidgetModel[];
};

/** Starting points offered on an empty workspace. */
export const analysisPresets: AnalysisPresetModel[] = [
  {
    id: "purchasing-overview",
    label: "ภาพรวมการรับซื้อ",
    description: "ปริมาณรับซื้อรายเดือน รายสาขา และสัดส่วนประเภทยาง",
    widgets: [
      { metricId: "volume-monthly", chartType: "line", span: 2 },
      { metricId: "volume-by-factory", chartType: "bar", span: 1 },
      { metricId: "volume-by-material", chartType: "pie", span: 1 },
    ],
  },
  {
    id: "quality-overview",
    label: "คุณภาพ และ %DRC",
    description: "%DRC รายเดือน รายสาขา และความครอบคลุมการทดสอบ",
    widgets: [
      { metricId: "drc-monthly", chartType: "line", span: 2 },
      { metricId: "drc-by-factory", chartType: "bar", span: 1 },
      { metricId: "test-coverage", chartType: "bar", span: 1 },
    ],
  },
  {
    id: "vendor-overview",
    label: "ผู้ขาย และความเสี่ยง",
    description: "ผู้ขายรายใหญ่ และการพึ่งพาผู้ขายอันดับ 1",
    widgets: [
      { metricId: "volume-by-vendor", chartType: "bar", span: 1 },
      { metricId: "vendor-dependency", chartType: "bar", span: 1 },
      { metricId: "vendor-dependency-monthly", chartType: "line", span: 2 },
    ],
  },
];
