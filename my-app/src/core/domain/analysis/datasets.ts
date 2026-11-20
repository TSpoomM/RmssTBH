import type { AnalysisMetricModel } from "@/src/core/models/analysis";
import type {
  AnalysisPeriod,
  AnalysisRankingDataset,
  AnalysisSeriesDataset,
  AnalysisWidgetSettings,
} from "@/src/core/models/analysis";
import type { LanguageMode } from "@/src/lib/navigation";

import { formatMonthLabel } from "@/src/lib/chartData";

// How an analysis widget's rows become what it draws: a ranking of entities,
// or series over months, quarters or years, each with its headline number.
// Sums for additive measures, volume-weighted averages for the rest.

/** One entity's value, with the volume weighting it when it is an average. */
export type RankRow = {
  name: string;
  value: number | null;
  weight?: number;
  /** The row's area on the source map, for area rankings. */
  code?: string;
};

/** One entity's value for one month. */
export type SeriesRow = RankRow & { month: string; key: string };

const isUsable = (value: number | null): value is number =>
  value !== null && Number.isFinite(value);

const sumOf = (rows: RankRow[]) =>
  rows.reduce(
    (total, row) => (isUsable(row.value) ? total + row.value : total),
    0,
  );

// Volume-weighted when rows carry a weight, so a %DRC average matches the
// figure the dedicated pages show; a plain mean otherwise.
const averageOf = (rows: RankRow[]) => {
  let weightedSum = 0;
  let weightTotal = 0;

  rows.forEach(({ value, weight = 1 }) => {
    if (!isUsable(value) || weight <= 0) {
      return;
    }

    weightedSum += value * weight;
    weightTotal += weight;
  });

  return weightTotal > 0 ? weightedSum / weightTotal : null;
};

const foldOf = (metric: AnalysisMetricModel, rows: RankRow[]) =>
  metric.additive ? sumOf(rows) : averageOf(rows);

/** Total weight of the rows, so a folded average can be weighted again. */
const weightOf = (rows: RankRow[]) =>
  rows.some((row) => row.weight !== undefined)
    ? rows.reduce((total, row) => total + (row.weight ?? 0), 0)
    : undefined;

const groupBy = <T>(rows: T[], getKey: (row: T) => string) => {
  const groups = new Map<string, T[]>();

  rows.forEach((row) => {
    const key = getKey(row);

    groups.set(key, [...(groups.get(key) ?? []), row]);
  });

  return groups;
};

const compareNames = (first: string, second: string) =>
  first.localeCompare(second, "th");

// Rows may repeat a name (e.g. one row per vendor *and* rubber type), so values
// are folded per name before ranking. Volumes add up; averages are weighted.
export const buildRanking = (
  rows: RankRow[],
  metric: AnalysisMetricModel,
  { limit, sort }: Pick<AnalysisWidgetSettings, "limit" | "sort">,
): AnalysisRankingDataset => {
  const byName = groupBy(rows, (row) => row.name || "-");
  const items = Array.from(byName, ([name, nameRows]) => {
    const code = nameRows.find((row) => row.code)?.code;

    return {
      name,
      value: foldOf(metric, nameRows) ?? 0,
      ...(code ? { code } : {}),
    };
  }).sort((first, second) =>
    sort === "name"
      ? compareNames(first.name, second.name)
      : sort === "asc"
        ? first.value - second.value
        : second.value - first.value,
  );

  return {
    kind: "ranking",
    items: items.slice(0, limit),
    // Summarised over every entity, not just the ones that fit in the chart.
    summary: foldOf(metric, rows),
    entityCount: byName.size,
  };
};

const periodOf = (month: string, period: AnalysisPeriod) => {
  const year = month.slice(0, 4);

  if (period === "year") return year;
  if (period === "quarter")
    return `${year}-Q${Math.ceil(Number(month.slice(5, 7)) / 3)}`;

  return month;
};

/** The month or quarter within its year, for comparing years: "03", "Q1". */
const periodWithinYear = (month: string, period: AnalysisPeriod) =>
  period === "quarter"
    ? `Q${Math.ceil(Number(month.slice(5, 7)) / 3)}`
    : month.slice(5, 7);

export const formatWithinYearLabel = (
  bucket: string,
  language: LanguageMode,
) =>
  bucket.startsWith("Q")
    ? bucket
    : new Date(2000, Number(bucket) - 1, 1).toLocaleDateString(
        language === "th" ? "th-TH" : "en-GB",
        { month: "short" },
      );

/**
 * An ISO week, `2025-W07`, with its Monday-to-Sunday dates:
 * "สัปดาห์ 7 · 10–16 ก.พ. 68" or "W7 · 10–16 Feb 2025".
 */
export const formatWeekLabel = (bucket: string, language: LanguageMode) => {
  const [year, week] = bucket.split("-W").map(Number);

  if (!year || !week) return bucket;
  // ISO week 1 holds 4 January; its Monday starts the year's weeks.
  const januaryFourth = new Date(Date.UTC(year, 0, 4));
  const monday = new Date(januaryFourth);

  monday.setUTCDate(4 - ((januaryFourth.getUTCDay() + 6) % 7) + (week - 1) * 7);
  const sunday = new Date(monday);

  sunday.setUTCDate(monday.getUTCDate() + 6);
  const locale = language === "th" ? "th-TH" : "en-GB";
  const month = (date: Date) =>
    date.toLocaleDateString(locale, { month: "short", timeZone: "UTC" });
  const yearText =
    language === "th"
      ? String(sunday.getUTCFullYear() + 543).slice(-2)
      : String(sunday.getUTCFullYear());
  const from =
    monday.getUTCMonth() === sunday.getUTCMonth()
      ? `${monday.getUTCDate()}`
      : `${monday.getUTCDate()} ${month(monday)}`;
  const range = `${from}–${sunday.getUTCDate()} ${month(sunday)} ${yearText}`;

  return language === "th"
    ? `สัปดาห์ ${week} · ${range}`
    : `W${week} · ${range}`;
};

export const formatYearLabel = (year: string, language: LanguageMode) =>
  String(Number(year) + (language === "th" ? 543 : 0));

export const formatPeriodLabel = (
  bucket: string,
  period: AnalysisPeriod,
  language: LanguageMode,
) => {
  if (period === "month") return formatMonthLabel(bucket, language);

  const year = Number(bucket.slice(0, 4)) + (language === "th" ? 543 : 0);

  return period === "year"
    ? String(year)
    : `Q${bucket.slice(-1)}/${String(year).slice(-2)}`;
};

export const buildSeries = (
  rows: SeriesRow[],
  metric: AnalysisMetricModel,
  {
    limit,
    period,
    split,
    summary,
  }: Pick<AnalysisWidgetSettings, "limit" | "period" | "summary"> &
    Partial<Pick<AnalysisWidgetSettings, "split">>,
  language: LanguageMode,
): AnalysisSeriesDataset => {
  // By year: one line per year, over the months (or quarters) of a year.
  const byYear = split === "year";
  const calendarBucketOf = (row: SeriesRow) => periodOf(row.month, period);
  const bucketOf = byYear
    ? (row: SeriesRow) => periodWithinYear(row.month, period)
    : calendarBucketOf;
  const keyOf = byYear
    ? (row: SeriesRow) => row.month.slice(0, 4)
    : (row: SeriesRow) => row.key;
  const buckets = Array.from(new Set(rows.map(bucketOf))).sort();
  const byKey = groupBy(rows, keyOf);
  // The largest series first (years: the latest ones, oldest first), then cut
  // to the limit; the headline number below still covers every series.
  const keys = byYear
    ? Array.from(byKey.keys())
        .sort()
        .slice(-limit)
        .map((key) => ({ key }))
    : Array.from(byKey.keys())
        .map((key) => ({ key, size: foldOf(metric, byKey.get(key)!) ?? 0 }))
        .sort((first, second) => second.size - first.size)
        .slice(0, limit);
  const series = keys.map(({ key }) => {
    const keyRows = byKey.get(key)!;
    const byBucket = groupBy(keyRows, bucketOf);

    return {
      name: byYear ? formatYearLabel(key, language) : keyRows[0].name,
      data: buckets.map((bucket) => {
        const bucketRows = byBucket.get(bucket);

        return bucketRows ? foldOf(metric, bucketRows) : null;
      }),
    };
  });
  // The headline number counts calendar periods, whichever way the lines go.
  const calendarBuckets = Array.from(
    new Set(rows.map(calendarBucketOf)),
  ).sort();
  const latestRows = rows.filter(
    (row) => calendarBucketOf(row) === calendarBuckets.at(-1),
  );
  const headline =
    summary === "total"
      ? sumOf(rows)
      : summary === "latest"
        ? foldOf(metric, latestRows)
        : metric.additive
          ? calendarBuckets.length
            ? sumOf(rows) / calendarBuckets.length
            : null
          : averageOf(rows);

  return {
    kind: "series",
    categories: buckets.map((bucket) =>
      byYear
        ? formatWithinYearLabel(bucket, language)
        : formatPeriodLabel(bucket, period, language),
    ),
    series,
    summary: headline,
    entityCount: byKey.size,
  };
};

/** Collapses every series into one, per month, for the "total" split. */
export const totalOf = (
  rows: SeriesRow[],
  metric: AnalysisMetricModel,
  name: string,
): SeriesRow[] =>
  Array.from(
    groupBy(rows, (row) => row.month),
    ([month, monthRows]) => ({
      month,
      key: "total",
      name,
      value: foldOf(metric, monthRows),
      weight: weightOf(monthRows),
    }),
  );
