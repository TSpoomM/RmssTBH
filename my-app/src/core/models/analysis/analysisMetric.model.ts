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
