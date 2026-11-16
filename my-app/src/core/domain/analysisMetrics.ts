import type {
  AnalysisChartType,
  AnalysisDimension,
  AnalysisMeasure,
  AnalysisMetricModel,
} from "@/src/core/models/analysis/analysisMetric.model";

export const analysisMeasureOrder: AnalysisMeasure[] = [
  "volume",
  "drc",
  "dependency",
  "coverage",
  "testAverage",
];

export const analysisDimensionOrder: AnalysisDimension[] = [
  "month",
  "factory",
  "material",
  "region",
  "province",
  "district",
  "vendor",
  "test",
];

const volume = {
  measure: "volume",
  additive: true,
  aggregate: "sum",
  decimals: 0,
  unit: "ton",
} as const;
const drc = {
  measure: "drc",
  additive: false,
  aggregate: "avg",
  decimals: 2,
  unit: "percent",
} as const;
const dependency = {
  measure: "dependency",
  additive: false,
  aggregate: "avg",
  decimals: 1,
  unit: "percent",
} as const;
const coverage = {
  measure: "coverage",
  additive: false,
  aggregate: "avg",
  decimals: 1,
  unit: "percent",
} as const;

// Each metric is one measure compared by one dimension; the chart builder and
// the widget editor pick a metric by that pair.
export const analysisMetrics: AnalysisMetricModel[] = [
  {
    ...volume,
    id: "volume-monthly",
    dimension: "month",
    kind: "series",
    splits: ["factory", "material", "total", "year"],
  },
  { ...volume, id: "volume-by-factory", dimension: "factory", kind: "ranking" },
  {
    ...volume,
    id: "volume-by-material",
    dimension: "material",
    kind: "ranking",
  },
  {
    ...volume,
    id: "volume-by-region",
    dimension: "region",
    kind: "ranking",
  },
  {
    ...volume,
    id: "volume-by-province",
    dimension: "province",
    kind: "ranking",
  },
  {
    ...volume,
    id: "volume-by-district",
    dimension: "district",
    kind: "ranking",
  },
  { ...volume, id: "volume-by-vendor", dimension: "vendor", kind: "ranking" },
  {
    ...drc,
    id: "drc-monthly",
    dimension: "month",
    kind: "series",
    aggregate: "latest",
    splits: ["factory", "material", "total", "year"],
  },
  { ...drc, id: "drc-by-factory", dimension: "factory", kind: "ranking" },
  { ...drc, id: "drc-by-material", dimension: "material", kind: "ranking" },
  { ...drc, id: "drc-by-region", dimension: "region", kind: "ranking" },
  { ...drc, id: "drc-by-province", dimension: "province", kind: "ranking" },
  { ...drc, id: "drc-by-district", dimension: "district", kind: "ranking" },
  { ...drc, id: "drc-by-vendor", dimension: "vendor", kind: "ranking" },
  {
    ...dependency,
    id: "vendor-dependency-monthly",
    dimension: "month",
    kind: "series",
    aggregate: "latest",
    splits: ["factory"],
  },
  {
    ...dependency,
    id: "vendor-dependency",
    dimension: "factory",
    kind: "ranking",
  },
  {
    ...coverage,
    id: "test-coverage-monthly",
    dimension: "month",
    kind: "series",
    aggregate: "latest",
    splits: ["test"],
  },
  { ...coverage, id: "test-coverage", dimension: "test", kind: "ranking" },
  {
    ...coverage,
    id: "test-coverage-by-factory",
    dimension: "factory",
    kind: "ranking",
  },
  {
    ...coverage,
    id: "test-coverage-by-vendor",
    dimension: "vendor",
    kind: "ranking",
  },
  {
    id: "test-average",
    measure: "testAverage",
    dimension: "test",
    kind: "ranking",
    additive: false,
    aggregate: "avg",
    decimals: 2,
    unit: "none",
    // Each test uses its own unit, so a table leads and a single summary number
    // across all of them would be meaningless.
    charts: ["table", "bar", "column"],
  },
];

export const getAnalysisMetric = (metricId: string) =>
  analysisMetrics.find((metric) => metric.id === metricId);

export const findAnalysisMetric = (
  measure: AnalysisMeasure,
  dimension: AnalysisDimension,
) =>
  analysisMetrics.find(
    (metric) => metric.measure === measure && metric.dimension === dimension,
  );

export const getMeasureDimensions = (measure: AnalysisMeasure) =>
  analysisDimensionOrder.filter((dimension) =>
    findAnalysisMetric(measure, dimension),
  );

export const getMetricChartTypes = (
  metric: AnalysisMetricModel,
): AnalysisChartType[] => {
  if (metric.charts) {
    return metric.charts;
  }

  if (metric.kind === "series") {
    return metric.additive
      ? ["line", "column", "table", "kpi"]
      : ["line", "table", "kpi"];
  }

  return metric.additive
    ? ["bar", "column", "pie", "table", "kpi"]
    : ["bar", "column", "table", "kpi"];
};

export const getDefaultChartType = (metric: AnalysisMetricModel) =>
  getMetricChartTypes(metric)[0];
