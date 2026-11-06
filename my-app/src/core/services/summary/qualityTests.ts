import type { MaterialQualityOverviewModel } from "@/src/core/models/dashboard/qualityRisk.model";

import { toNumber } from "@/src/lib/formatters";

// The eight lab tests, in display order. Each document's value is the average
// of its lines; zero means "not tested" (DRC outside 1–100 is a bad reading).
export const qualityTests = [
  {
    name: "DRC",
    key: "drc",
    expression: "CASE WHEN `DRC` BETWEEN 1 AND 100 THEN `DRC` END",
  },
  { name: "Dirt", key: "dirt", expression: "NULLIF(`Dirt`, 0)" },
  { name: "N2", key: "n2", expression: "NULLIF(`N2`, 0)" },
  { name: "P0", key: "p0", expression: "NULLIF(`P0`, 0)" },
  { name: "P30", key: "p30", expression: "NULLIF(`P30`, 0)" },
  { name: "PRI", key: "pri", expression: "NULLIF(`PRI`, 0)" },
  { name: "MV", key: "mv", expression: "NULLIF(`MV`, 0)" },
  { name: "Ash", key: "ash", expression: "NULLIF(`Ash`, 0)" },
] as const;

export type QualityTestKey = (typeof qualityTests)[number]["key"];

type DbNumber = number | string | null;

/** Per-test averages, one column per test key. */
export type QualityAverageRow = Record<QualityTestKey, DbNumber>;

/** Per-test document counts and averages, as `testSummaryColumns` names them. */
export type QualitySummaryRow = Record<
  `${QualityTestKey}Count` | `${QualityTestKey}Average`,
  DbNumber
>;

export const materialDocumentExpression =
  "NULLIF(TRIM(`Material Document`), '')";

const columns = (build: (key: QualityTestKey, expression: string) => string) =>
  qualityTests.map(({ key, expression }) => build(key, expression)).join(",\n");

/** A test's total in the summary table, such as `test_pri_sum`. */
export const testSummaryColumn = (key: string, total: "sum" | "count") =>
  `\`test_${key}_${total}\``;

/**
 * Each test's average over a document's lines, named by the test key. The
 * summary holds each test's sum and count, so the average is rebuilt from them.
 */
export const documentTestColumns = columns(
  (key) =>
    `SUM(${testSummaryColumn(key, "sum")}) / NULLIF(SUM(${testSummaryColumn(key, "count")}), 0) AS ${key}`,
);

/** Over documents: how many have each test, and its average. */
export const testSummaryColumns = columns(
  (key) => `COUNT(${key}) AS ${key}Count, AVG(${key}) AS ${key}Average`,
);

/** Over documents: each test's average, named by the test key. */
export const testAverageColumns = columns((key) => `AVG(${key}) AS ${key}`);

const otherTests = qualityTests.filter(({ key }) => key !== "drc");

/** A document has a test besides DRC. */
export const hasOtherTestPredicate = otherTests
  .map(({ key }) => `${key} IS NOT NULL`)
  .join(" OR ");

/** A document counts as tested when it has DRC and at least one other test. */
export const testedDocumentPredicate = `drc IS NOT NULL AND (${hasOtherTestPredicate})`;

type SummaryInput = Partial<QualitySummaryRow> | undefined;

/** One result per test from a `testSummaryColumns` row; an average of NULL stays NULL. */
export const toTestTrendResults = (row: SummaryInput, totalCount: number) =>
  qualityTests.map(({ name, key }) => {
    const inspectedCount = toNumber(row?.[`${key}Count`]);
    const average = row?.[`${key}Average`] ?? null;

    return {
      testName: name,
      coveragePercent: totalCount > 0 ? (inspectedCount / totalCount) * 100 : 0,
      inspectedCount,
      averageValue: average === null ? null : toNumber(average),
    };
  });

/** As `toTestTrendResults`, reading an untested average as 0 for the overview tables. */
export const toTestResults = (
  row: SummaryInput,
  totalCount: number,
): MaterialQualityOverviewModel[] =>
  toTestTrendResults(row, totalCount).map((test) => ({
    ...test,
    averageValue: test.averageValue ?? 0,
  }));
