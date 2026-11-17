import type {
  IntakeReport,
  IntakeWeek,
  MonthValues,
  YearMonths,
} from "@/src/core/models/report";

import { rubberTypeOf, rubberTypes } from "@/src/core/domain/materialGroups";

export type IntakeMonthRow = {
  year: number;
  /** 1–12. */
  month: number;
  materialDescription: string;
  tons: number;
};

export type IntakeDayRow = {
  /** YYYY-MM-DD. */
  day: string;
  tons: number;
};

/** How many years before the current one the average and median cover. */
export const intakeAverageYears = 10;

const emptyMonths = (): MonthValues => Array(12).fill(null);

const add = (values: MonthValues, index: number, tons: number) => {
  values[index] = (values[index] ?? 0) + tons;
};

const sum = (values: MonthValues) =>
  values.some((value) => value !== null)
    ? values.reduce<number>((total, value) => total + (value ?? 0), 0)
    : null;

const mean = (values: number[]) =>
  values.length
    ? values.reduce((total, value) => total + value, 0) / values.length
    : null;

export const median = (values: number[]) => {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);

  return sorted.length % 2
    ? sorted[middle]
    : (sorted[middle - 1] + sorted[middle]) / 2;
};

// Each month (and the year total) over the years that have data for it.
const combine = (
  years: YearMonths[],
  reduce: (values: number[]) => number | null,
): YearMonths => ({
  year: 0,
  months: Array.from({ length: 12 }, (_, index) =>
    reduce(
      years
        .map((year) => year.months[index])
        .filter((value): value is number => value !== null),
    ),
  ),
  total: reduce(
    years
      .map((year) => year.total)
      .filter((value): value is number => value !== null),
  ),
});

const dayNumber = (day: string) => Date.parse(`${day}T00:00:00Z`) / 86_400_000;
const dayText = (day: number) =>
  new Date(day * 86_400_000).toISOString().slice(0, 10);

/**
 * The current year's weeks, Monday to Sunday. A week counts the days with a
 * purchase, so its daily average leaves out days without one.
 */
export const intakeWeeks = (days: IntakeDayRow[], year: number) => {
  const weeks = new Map<number, IntakeWeek>();

  days
    .filter((row) => row.day.startsWith(`${year}-`) && row.tons !== 0)
    .forEach((row) => {
      const day = dayNumber(row.day);
      // 1970-01-01 was a Thursday, so Monday is (day + 3) % 7 === 0.
      const monday = day - ((day + 3) % 7);
      const week = weeks.get(monday) ?? {
        from: dayText(monday),
        to: dayText(monday + 6),
        days: 0,
        tons: 0,
      };

      week.days += 1;
      week.tons += row.tons;
      weeks.set(monday, week);
    });

  return [...weeks.entries()].sort(([a], [b]) => a - b).map(([, week]) => week);
};

/**
 * RM Intake: tons by year and month, the current (latest) year by rubber
 * type, its weeks, and the average and median of up to ten years before it.
 */
export const buildIntakeReport = (
  months: IntakeMonthRow[],
  days: IntakeDayRow[],
): IntakeReport => {
  const byYear = new Map<number, MonthValues>();
  const years = [...new Set(months.map((row) => row.year))].sort(
    (a, b) => a - b,
  );
  const currentYear = years.at(-1) ?? null;
  const typeMonths = new Map(rubberTypes.map((type) => [type, emptyMonths()]));

  months.forEach((row) => {
    const values = byYear.get(row.year) ?? emptyMonths();

    add(values, row.month - 1, row.tons);
    byYear.set(row.year, values);
    if (row.year === currentYear)
      add(
        typeMonths.get(rubberTypeOf(row.materialDescription))!,
        row.month - 1,
        row.tons,
      );
  });
  const history = years.map((year) => {
    const values = byYear.get(year)!;

    return { year, months: values, total: sum(values) };
  });
  const previous = history.slice(0, -1).slice(-intakeAverageYears);

  return {
    history,
    currentYear,
    lastDate:
      days.reduce<string | null>(
        (latest, row) => (!latest || row.day > latest ? row.day : latest),
        null,
      ) ?? null,
    averageYears: previous.map((row) => row.year),
    average: previous.length ? combine(previous, mean) : null,
    median: previous.length ? combine(previous, median) : null,
    types: rubberTypes.map((type) => {
      const values = typeMonths.get(type)!;

      return {
        type,
        year: currentYear ?? 0,
        months: values,
        total: sum(values),
      };
    }),
    weeks: currentYear === null ? [] : intakeWeeks(days, currentYear),
  };
};
