export type AnalysisMetricGroup = "purchasing" | "vendor" | "drc" | "quality";

/** "series" is one value per month per entity; "ranking" is one value per entity. */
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

export type AnalysisMetricId =
  | "volume-monthly"
  | "volume-by-factory"
  | "volume-by-material"
  | "volume-by-province"
  | "volume-by-vendor"
  | "vendor-dependency"
  | "vendor-dependency-monthly"
  | "drc-monthly"
  | "drc-by-factory"
  | "drc-by-vendor"
  | "drc-by-province"
  | "test-coverage"
  | "test-average";

export type AnalysisMetricModel = {
  id: AnalysisMetricId;
  group: AnalysisMetricGroup;
  kind: AnalysisMetricKind;
  /**
   * Whether values may be added up. Volumes may (so they stack and work in a
   * pie); averages and shares may not, so those chart types are not offered.
   */
  additive: boolean;
  aggregate: AnalysisAggregate;
  decimals: number;
  unit: AnalysisMetricUnit;
  /** Overrides the chart types derived from `kind`/`additive`; first is default. */
  charts?: AnalysisChartType[];
};
