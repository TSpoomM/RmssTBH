import type {
  AnalysisChartType,
  AnalysisMetricGroup,
  AnalysisMetricModel,
} from "@/src/core/models/analysis/analysisMetric.model";

export const analysisMetricGroupOrder: AnalysisMetricGroup[] = [
  "purchasing",
  "vendor",
  "drc",
  "quality",
];

export const analysisMetrics: AnalysisMetricModel[] = [
  {
    id: "volume-monthly",
    group: "purchasing",
    kind: "series",
    additive: true,
    aggregate: "sum",
    decimals: 0,
    unit: "ton",
  },
  {
    id: "volume-by-factory",
    group: "purchasing",
    kind: "ranking",
    additive: true,
    aggregate: "sum",
    decimals: 0,
    unit: "ton",
  },
  {
    id: "volume-by-material",
    group: "purchasing",
    kind: "ranking",
    additive: true,
    aggregate: "sum",
    decimals: 0,
    unit: "ton",
  },
  {
    id: "volume-by-province",
    group: "purchasing",
    kind: "ranking",
    additive: true,
    aggregate: "sum",
    decimals: 0,
    unit: "ton",
  },
  {
    id: "volume-by-vendor",
    group: "vendor",
    kind: "ranking",
    additive: true,
    aggregate: "sum",
    decimals: 0,
    unit: "ton",
  },
  {
    id: "vendor-dependency",
    group: "vendor",
    kind: "ranking",
    additive: false,
    aggregate: "avg",
    decimals: 1,
    unit: "percent",
  },
  {
    id: "vendor-dependency-monthly",
    group: "vendor",
    kind: "series",
    additive: false,
    aggregate: "latest",
    decimals: 1,
    unit: "percent",
  },
  {
    id: "drc-monthly",
    group: "drc",
    kind: "series",
    additive: false,
    aggregate: "latest",
    decimals: 2,
    unit: "percent",
  },
  {
    id: "drc-by-factory",
    group: "drc",
    kind: "ranking",
    additive: false,
    aggregate: "avg",
    decimals: 2,
    unit: "percent",
  },
  {
    id: "drc-by-vendor",
    group: "drc",
    kind: "ranking",
    additive: false,
    aggregate: "avg",
    decimals: 2,
    unit: "percent",
  },
  {
    id: "drc-by-province",
    group: "quality",
    kind: "ranking",
    additive: false,
    aggregate: "avg",
    decimals: 2,
    unit: "percent",
  },
  {
    id: "test-coverage",
    group: "quality",
    kind: "ranking",
    additive: false,
    aggregate: "avg",
    decimals: 1,
    unit: "percent",
  },
  {
    id: "test-average",
    group: "quality",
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
