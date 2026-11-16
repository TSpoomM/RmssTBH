import type { AnalysisPresetModel } from "@/src/core/models/analysis/analysisWidget.model";

/** Starting points, offered on an empty workspace and from the workspace bar. */
export const analysisPresets: AnalysisPresetModel[] = [
  {
    id: "purchasing-overview",
    widgets: [
      { metricId: "volume-monthly", chartType: "line", span: 6 },
      { metricId: "volume-by-factory", chartType: "bar", span: 3 },
      { metricId: "volume-by-material", chartType: "pie", span: 3 },
    ],
  },
  {
    // Is this month more or less than the same month last year?
    id: "year-compare",
    widgets: [
      {
        metricId: "volume-monthly",
        chartType: "line",
        span: 6,
        settings: { split: "year" },
      },
      {
        metricId: "volume-monthly",
        chartType: "column",
        span: 3,
        settings: { split: "year", period: "quarter" },
      },
      {
        metricId: "drc-monthly",
        chartType: "line",
        span: 3,
        settings: { split: "year" },
      },
    ],
  },
  {
    id: "quality-overview",
    widgets: [
      { metricId: "drc-monthly", chartType: "line", span: 6 },
      { metricId: "drc-by-factory", chartType: "bar", span: 3 },
      { metricId: "test-coverage", chartType: "bar", span: 3 },
    ],
  },
  {
    id: "vendor-overview",
    widgets: [
      { metricId: "volume-by-vendor", chartType: "bar", span: 3 },
      {
        metricId: "vendor-dependency",
        chartType: "bar",
        span: 3,
        settings: { target: 50 },
      },
      {
        metricId: "vendor-dependency-monthly",
        chartType: "line",
        span: 6,
        settings: { target: 50 },
      },
    ],
  },
  {
    id: "area-overview",
    widgets: [
      { metricId: "volume-by-region", chartType: "bar", span: 3 },
      {
        metricId: "drc-by-region",
        chartType: "bar",
        span: 3,
        settings: { averageLine: true },
      },
      { metricId: "volume-by-province", chartType: "bar", span: 3 },
      {
        metricId: "drc-by-province",
        chartType: "bar",
        span: 3,
        settings: { averageLine: true },
      },
      { metricId: "volume-by-district", chartType: "bar", span: 3 },
      {
        metricId: "drc-by-district",
        chartType: "bar",
        span: 3,
        settings: { averageLine: true },
      },
    ],
  },
];
