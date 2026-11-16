import type { MaterialQualityOverviewModel } from "@/src/core/models/dashboard/qualityRisk.model";

import { lineDrcExpression } from "./sql";

import { toNumber } from "@/src/lib/formatters";

// The eight tests, in display order, as each purchase line's reading; NULL is
// "not tested". Lab results of zero are untested. %DRC is the line's quantity
// over its gross weight, as on the %DRC page (readings outside 1–100 are bad),
// not the lab's DRC column. Every average weights each line by its quantity.
export const qualityTests = [
  {
    name: "DRC",
    key: "drc",
    expression: `CASE WHEN ${lineDrcExpression} BETWEEN 1 AND 100 THEN ${lineDrcExpression} END`,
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

/**
 * A test's total in the summary table, over the document's tested lines:
 * `sum` is reading × quantity, `qty` their quantity, `count` how many.
 */
export const testSummaryColumn = (
  key: string,
  total: "sum" | "qty" | "count",
) => `\`test_${key}_${total}\``;

/** The quantity column a document's test is weighted by, such as `priQty`. */
const weightColumn = (key: QualityTestKey) => `${key}Qty`;

/**
 * Each test's quantity-weighted average over a document's lines, named by the
 * test key, with the quantity it covers (`priQty`) to weight it again.
 */
export const documentTestColumns = columns(
  (key) =>
    `SUM(${testSummaryColumn(key, "sum")}) / NULLIF(SUM(${testSummaryColumn(key, "qty")}), 0) AS ${key},\n` +
    `SUM(${testSummaryColumn(key, "qty")}) AS ${weightColumn(key)}`,
);

/**
 * A test's average over documents, each weighted by the quantity it was
 * measured on: the same as weighting every tested line by its quantity.
 */
export const weightedTestAverage = (key: QualityTestKey) =>
  `SUM(${key} * ${weightColumn(key)}) / NULLIF(SUM(CASE WHEN ${key} IS NOT NULL THEN ${weightColumn(key)} END), 0)`;

/** Over documents: how many have each test, and its average. */
export const testSummaryColumns = columns(
  (key) =>
    `COUNT(${key}) AS ${key}Count, ${weightedTestAverage(key)} AS ${key}Average`,
);

/** Over documents: each test's average, named by the test key. */
export const testAverageColumns = columns(
  (key) => `${weightedTestAverage(key)} AS ${key}`,
);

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
