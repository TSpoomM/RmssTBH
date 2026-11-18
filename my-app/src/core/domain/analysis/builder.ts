import type {
  AnalysisChartType,
  AnalysisDimension,
  AnalysisMeasure,
  AnalysisMetricModel,
  AnalysisMetricUnit,
} from "@/src/core/models/analysis";

// Charts the person puts together: a value (and maybe a second one, drawn as
// a line on its own axis), what it is compared by, and what each line or
// bar is split by. Any value works with any comparison, so the page is not
// limited to a list of ready-made metrics; one query (see
// services/analysis/builder.ts) answers them all.

/** What a built chart measures. */
export type BuildMeasure = "tons" | "drc" | "vendors" | "lines";

/** What a built chart compares it by, or splits it by. */
export type BuildDimension =
  | "month"
  | "quarter"
  | "year"
  // The month within its year (Jan to Dec), to compare years month by month.
  | "monthOfYear"
  | "factory"
  | "material"
  | "region"
  | "province"
  | "district"
  | "vendor";

export type AnalysisQuery = {
  measure: BuildMeasure;
  /** A second value, as a line on the right axis; never with a split. */
  measure2?: BuildMeasure;
  by: BuildDimension;
  split?: BuildDimension;
};

export const buildMeasures: BuildMeasure[] = [
  "tons",
  "drc",
  "vendors",
  "lines",
];

export const timeDimensions: BuildDimension[] = [
  "month",
  "quarter",
  "year",
  "monthOfYear",
];
export const thingDimensions: BuildDimension[] = [
  "factory",
  "material",
  "vendor",
];
export const areaDimensions: BuildDimension[] = [
  "region",
  "province",
  "district",
];
export const buildDimensions = [
  ...timeDimensions,
  ...thingDimensions,
  ...areaDimensions,
];

/** The custom widget's metric id; its query lives on the widget. */
export const customMetricId = "custom";

export const isTimeDimension = (dimension: BuildDimension | undefined) =>
  dimension !== undefined && timeDimensions.includes(dimension);

export const measureUnit: Record<BuildMeasure, AnalysisMetricUnit> = {
  tons: "ton",
  drc: "percent",
  vendors: "none",
  lines: "none",
};

// Whether values of the measure add up across groups: tons and lines do; an
// average or a count of distinct vendors does not.
export const isAdditiveMeasure = (measure: BuildMeasure) =>
  measure === "tons" || measure === "lines";

// The catalog's names for the measure and dimension, for labels and axes.
const catalogMeasure: Record<BuildMeasure, AnalysisMeasure> = {
  tons: "volume",
  drc: "drc",
  vendors: "vendorCount",
  lines: "lineCount",
};

const catalogDimension = (dimension: BuildDimension): AnalysisDimension =>
  isTimeDimension(dimension) ? "month" : (dimension as AnalysisDimension);

/** The chart types a query can be drawn as; the first is the default. */
export const queryChartTypes = (query: AnalysisQuery): AnalysisChartType[] => {
  if (query.measure2) return ["combo", "table"];
  const additive = isAdditiveMeasure(query.measure);

  if (isTimeDimension(query.by)) return ["line", "column", "table", "kpi"];
  if (query.split) return ["column", "line", "table"];

  return [
    "bar",
    "column",
    ...(additive ? (["pie"] as const) : []),
    ...(areaDimensions.includes(query.by) ? (["map"] as const) : []),
    "table",
    "kpi",
  ];
};

/**
 * Keeps a query to what can be drawn: no split by what it is compared by,
 * no second value with a split, and years split month by month.
 */
export const fitQuery = (query: AnalysisQuery): AnalysisQuery => {
  const fitted: AnalysisQuery = { measure: query.measure, by: query.by };

  if (query.measure2 && query.measure2 !== query.measure && !query.split) {
    fitted.measure2 = query.measure2;
  } else if (query.split && query.split !== query.by) {
    fitted.split = query.split;
  }

  return fitted;
};

/** The metric a query stands for, so it draws like any catalog metric. */
export const queryToMetric = (query: AnalysisQuery): AnalysisMetricModel => {
  const additive = isAdditiveMeasure(query.measure);
  const series =
    isTimeDimension(query.by) ||
    Boolean(query.split) ||
    Boolean(query.measure2);

  return {
    id: customMetricId,
    measure: catalogMeasure[query.measure],
    dimension: catalogDimension(query.by),
    kind: series ? "series" : "ranking",
    additive,
    aggregate: additive ? "sum" : "avg",
    decimals: query.measure === "drc" ? 2 : 0,
    unit: measureUnit[query.measure],
    charts: queryChartTypes(query),
    query,
  };
};

// How a query is written into the URL: measure~measure2~by~split.
export const serializeQuery = (query: AnalysisQuery) =>
  [query.measure, query.measure2 ?? "", query.by, query.split ?? ""].join("~");

export const parseQuery = (value: string | undefined) => {
  const [measure, measure2, by, split] = (value ?? "").split("~");
  const isMeasure = (text: string | undefined): text is BuildMeasure =>
    buildMeasures.includes(text as BuildMeasure);
  const isDimension = (text: string | undefined): text is BuildDimension =>
    buildDimensions.includes(text as BuildDimension);

  if (!isMeasure(measure) || !isDimension(by)) return undefined;

  return fitQuery({
    measure,
    by,
    ...(isMeasure(measure2) ? { measure2 } : {}),
    ...(isDimension(split) ? { split } : {}),
  });
};
