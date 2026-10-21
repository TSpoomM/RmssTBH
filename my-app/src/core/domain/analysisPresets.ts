import type { AnalysisPresetModel } from "@/src/core/models/analysis/analysisWidget.model";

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
