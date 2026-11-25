import type {
  AnalysisChartType,
  AnalysisDimension,
  AnalysisMeasure,
  AnalysisWidgetSettings,
} from "@/src/core/models/analysis";
import type {
  AnalysisQuery,
  BuildDimension,
  BuildMeasure,
} from "@/src/core/domain/analysis/builder";
import type { AnalysisFilterChoices } from "@/src/components/pages/analysis/widgetEditorSections";
import type { Dictionary } from "@/src/i18n/dictionary";
import type { LanguageMode } from "@/src/lib/navigation";

import {
  areaDimensions,
  newValue,
  thingDimensions,
} from "@/src/core/domain/analysis/builder";
import { analysisMeasureOrder } from "@/src/core/domain/analysis/metrics";

/*
 * The chart editor's rules, apart from the editor: which chart types it
 * offers, what a ready-made metric is as a built query, and the chart's own
 * period. Pure, so the editor's parts share them.
 */

/**
 * The chart types as the person picks them. Bars or lines of several values
 * are one "combo" chart underneath, with each value's own kind.
 */
export type ChartPick =
  | "column"
  | "stacked"
  | "percent"
  | "line"
  | "area"
  | "combo"
  | "bar"
  | "scatter"
  | "pie"
  | "donut"
  | "map"
  | "table"
  | "report"
  | "kpi";

export const chartPicks: ChartPick[] = [
  "column",
  "stacked",
  "percent",
  "bar",
  "line",
  "area",
  "combo",
  "scatter",
  "pie",
  "donut",
  "map",
  "table",
  "report",
  "kpi",
];

// The ready-made metrics the builder cannot put together: their own
// calculations. The reports' parts are not offered: any chart is drawn as
// a report table instead ("report" chart type).
export const readyMadeMeasures: AnalysisMeasure[] = analysisMeasureOrder.filter(
  (measure) => !["volume", "drc", "report"].includes(measure),
);

export const defaultQuery: AnalysisQuery = {
  values: [newValue("tons", 0)],
  by: "month",
};

/** Builds the query a catalog metric would be, where it can be built. */
export const queryOfCatalog = (
  measure: AnalysisMeasure,
  dimension: AnalysisDimension,
): AnalysisQuery | null => {
  const builtMeasure: BuildMeasure | null =
    measure === "volume" ? "tons" : measure === "drc" ? "drc" : null;
  const by: BuildDimension | null =
    dimension === "month"
      ? "month"
      : [...thingDimensions, ...areaDimensions].includes(
            dimension as BuildDimension,
          )
        ? (dimension as BuildDimension)
        : null;

  return builtMeasure && by
    ? { values: [newValue(builtMeasure, 0)], by }
    : null;
};

// Ready-made metrics in the value dropdown, apart from the built values.
export const specialPrefix = "special:";

/** The ready-made metrics offered with the values: picking one draws it. */
export const specialOptions = (t: Dictionary["analysis"]) =>
  readyMadeMeasures.map((measure) => ({
    id: `${specialPrefix}${measure}`,
    label: t.measures[measure],
    description: t.builder.specialGroup,
  }));

/** What a built chart looks like now, as the person picks it. */
export const chartPickOf = (
  chartType: AnalysisChartType,
  query: AnalysisQuery,
): ChartPick => {
  if (chartType !== "combo") return chartType as ChartPick;
  const kinds = new Set(query.values.map((value) => value.kind));

  return kinds.size > 1 ? "combo" : ([...kinds][0] ?? "combo");
};

/** Why a chart type cannot be picked for the query as it is, if it cannot. */
export const whyNotPick = (
  pick: ChartPick,
  query: AnalysisQuery,
  unavailable: Pick<
    Dictionary["analysis"]["builder"]["unavailable"],
    "single" | "area"
  >,
): string | null => {
  const single = query.values.length === 1 && !query.split;

  // Like a spreadsheet, any data can be drawn as any chart; only a map
  // needs areas, and a summary number one value.
  switch (pick) {
    case "map":
      if (!single) return unavailable.single;

      return areaDimensions.includes(query.by) ? null : unavailable.area;
    case "kpi":
      return query.values.length > 1 || query.split ? unavailable.single : null;
    default:
      return null;
  }
};

// Which period a chart shows: the page's, or its own.
export type PeriodMode = "page" | "year" | "months" | "since";

export const periodModeOf = (
  filter: AnalysisWidgetSettings["filter"],
): PeriodMode =>
  filter.lastMonths
    ? "months"
    : filter.currentYear
      ? "year"
      : filter.fromDate && !filter.toDate
        ? "since"
        : "page";

/** The months with data, newest first, as `YYYY-MM-01`. */
export const monthOptions = ({
  firstDate,
  lastDate,
}: AnalysisFilterChoices["dateRange"]) => {
  if (!firstDate || !lastDate) return [];
  const months: string[] = [];
  const cursor = new Date(
    Date.UTC(Number(lastDate.slice(0, 4)), Number(lastDate.slice(5, 7)) - 1, 1),
  );
  const first = `${firstDate.slice(0, 7)}-01`;

  while (cursor.toISOString().slice(0, 10) >= first && months.length < 240) {
    months.push(cursor.toISOString().slice(0, 10));
    cursor.setUTCMonth(cursor.getUTCMonth() - 1);
  }

  return months;
};

// A month's first day as the month and year: "ก.ค. 2569", "Jul 2026".
export const formatMonthStart = (date: string, language: LanguageMode) =>
  new Date(`${date}T00:00:00`).toLocaleDateString(
    language === "th" ? "th-TH" : "en-GB",
    { month: "short", year: "numeric" },
  );

// The colour a value is drawn in, as the chart draws it.
export const valueColor = (index: number) =>
  `var(--chart-${index === 0 ? 1 : index + 2})`;
