import type {
  AnalysisChartType,
  AnalysisDimension,
  AnalysisMeasure,
  AnalysisMetricModel,
  AnalysisMetricUnit,
} from "@/src/core/models/analysis";

// Charts the person puts together: what runs along the X axis, one or more
// values up the Y axes (each as bars or a line, on the left or the right
// axis), and optionally what one value's bars or lines are split by. Any
// value works with any X axis, so the page is not limited to a list of
// ready-made metrics; one query (see services/analysis/builder.ts) answers
// them all.

/** What a built chart measures. */
export type BuildMeasure =
  | "tons"
  | "drc"
  | "vendors"
  | "lines"
  // Tons a receiving day: the tons over the days with a purchase.
  | "tonsPerDay"
  // Days with a purchase.
  | "days";

/** What a built chart compares it by, or splits it by. */
export type BuildDimension =
  | "month"
  // The ISO week (Monday to Sunday) of its year.
  | "week"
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

/** One value up a Y axis: how it is drawn and on which axis. */
export type BuildValue = {
  measure: BuildMeasure;
  kind: "column" | "line";
  axis: "left" | "right";
};

export type AnalysisQuery = {
  /** The values, at least one; several are drawn together (bars and lines). */
  values: BuildValue[];
  /** The X axis. */
  by: BuildDimension;
  /** Splits a single value into a bar or line per group. */
  split?: BuildDimension;
};

export const buildMeasures: BuildMeasure[] = [
  "tons",
  "drc",
  "tonsPerDay",
  "days",
  "vendors",
  "lines",
];

/** The most values one chart draws. */
export const maxValues = 4;

export const timeDimensions: BuildDimension[] = [
  "month",
  "week",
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
  tonsPerDay: "ton",
  days: "none",
};

// Whether values of the measure add up across groups: tons and lines do; an
// average or a count of distinct vendors does not.
export const isAdditiveMeasure = (measure: BuildMeasure) =>
  measure === "tons" || measure === "lines";

/** The first value, which names the chart, ranks its groups and is summed. */
export const primaryMeasure = (query: AnalysisQuery) => query.values[0].measure;

/** A value as it is added: bars on the left, or a line on the right. */
export const newValue = (
  measure: BuildMeasure,
  index: number,
  first?: BuildValue,
): BuildValue =>
  index === 0
    ? { measure, kind: "column", axis: "left" }
    : {
        measure,
        kind: "line",
        // A value in another unit gets the other axis.
        axis:
          first && measureUnit[first.measure] === measureUnit[measure]
            ? first.axis
            : "right",
      };

// The catalog's names for the measure and dimension, for labels and axes.
const catalogMeasure: Record<BuildMeasure, AnalysisMeasure> = {
  tons: "volume",
  drc: "drc",
  vendors: "vendorCount",
  lines: "lineCount",
  tonsPerDay: "volume",
  days: "lineCount",
};

const catalogDimension = (dimension: BuildDimension): AnalysisDimension =>
  isTimeDimension(dimension) ? "month" : (dimension as AnalysisDimension);

// Every chart type a built chart can be drawn as, whatever its data, the
// way a spreadsheet draws any range as any chart. Only a map needs areas.
const anyDataChartTypes: AnalysisChartType[] = [
  "column",
  "stacked",
  "percent",
  "bar",
  "line",
  "area",
  "scatter",
  "pie",
  "donut",
  "table",
  // A table in the reports' style: totals, averages and shares.
  "report",
  "kpi",
];

/** The chart types a query can be drawn as; the first is the default. */
export const queryChartTypes = (query: AnalysisQuery): AnalysisChartType[] => {
  const first: AnalysisChartType =
    query.values.length > 1
      ? "combo"
      : isTimeDimension(query.by)
        ? "line"
        : query.split
          ? "column"
          : "bar";
  const map =
    query.values.length === 1 &&
    !query.split &&
    areaDimensions.includes(query.by)
      ? (["map"] as const)
      : [];

  return [
    first,
    ...(query.values.length > 1 && first !== "combo" ? ["combo" as const] : []),
    ...anyDataChartTypes.filter((type) => type !== first),
    ...map,
  ];
};

/**
 * Keeps a query to what can be drawn: one to `maxValues` different values,
 * no split by the X axis itself, and a split only of a single value.
 */
export const fitQuery = (query: AnalysisQuery): AnalysisQuery => {
  const seen = new Set<BuildMeasure>();
  const values = query.values
    .filter((value) => !seen.has(value.measure) && seen.add(value.measure))
    .slice(0, maxValues);
  const fitted: AnalysisQuery = {
    values: values.length ? values : [newValue("tons", 0)],
    by: query.by,
  };

  if (fitted.values.length === 1 && query.split && query.split !== query.by) {
    fitted.split = query.split;
  }

  return fitted;
};

/** The metric a query stands for, so it draws like any catalog metric. */
export const queryToMetric = (query: AnalysisQuery): AnalysisMetricModel => {
  const measure = primaryMeasure(query);
  const additive = isAdditiveMeasure(measure);
  const series =
    isTimeDimension(query.by) ||
    Boolean(query.split) ||
    query.values.length > 1;

  return {
    id: customMetricId,
    measure: catalogMeasure[measure],
    dimension: catalogDimension(query.by),
    kind: series ? "series" : "ranking",
    additive,
    aggregate: additive ? "sum" : "avg",
    decimals: measure === "drc" || measure === "tonsPerDay" ? 2 : 0,
    unit: measureUnit[measure],
    charts: queryChartTypes(query),
    query,
  };
};

const kindCodes = { column: "c", line: "l" } as const;
const axisCodes = { left: "l", right: "r" } as const;

// How a query is written into the URL: the values (measure-kind-axis, joined
// by "_"), the X axis and the split: `tons-c-l_drc-l-r~region~`.
export const serializeQuery = (query: AnalysisQuery) =>
  [
    query.values
      .map(
        (value) =>
          `${value.measure}-${kindCodes[value.kind]}-${axisCodes[value.axis]}`,
      )
      .join("_"),
    query.by,
    query.split ?? "",
  ].join("~");

const isBuildMeasure = (text: string | undefined): text is BuildMeasure =>
  buildMeasures.includes(text as BuildMeasure);
const isDimension = (text: string | undefined): text is BuildDimension =>
  buildDimensions.includes(text as BuildDimension);

export const parseQuery = (text: string | undefined) => {
  const parts = (text ?? "").split("~");

  // The first format: measure~second measure~by~split.
  if (parts.length === 4) {
    const [measure, measure2, by, split] = parts;

    if (!isBuildMeasure(measure) || !isDimension(by)) return undefined;

    return fitQuery({
      values: [
        newValue(measure, 0),
        ...(isBuildMeasure(measure2) ? [newValue(measure2, 1)] : []),
      ],
      by,
      ...(isDimension(split) ? { split } : {}),
    });
  }
  const [valuesText, by, split] = parts;
  const values = (valuesText ?? "")
    .split("_")
    .flatMap((entry): BuildValue[] => {
      const [measure, kind, axis] = entry.split("-");

      return isBuildMeasure(measure)
        ? [
            {
              measure,
              kind: kind === "l" ? "line" : "column",
              axis: axis === "r" ? "right" : "left",
            },
          ]
        : [];
    });

  if (!values.length || !isDimension(by)) return undefined;

  return fitQuery({
    values,
    by,
    ...(isDimension(split) ? { split } : {}),
  });
};
