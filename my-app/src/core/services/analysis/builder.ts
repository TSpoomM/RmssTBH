import type { RowDataPacket } from "mysql2";
import type {
  AnalysisDataset,
  AnalysisWidgetSettings,
} from "@/src/core/models/analysis";
import type {
  AnalysisQuery,
  BuildDimension,
  BuildMeasure,
} from "@/src/core/domain/analysis/builder";
import type { LanguageMode } from "@/src/lib/navigation";

import { MaterialQueryService } from "@/src/core/services/dashboard/materialQuery";
import { AreaCoder } from "@/src/core/services/analysis/areaCodes";
import { PurchasingSummaryService } from "@/src/core/services/dashboard/purchasing";
import {
  districtExpression,
  districtLocalExpression,
  documentDateColumnName,
  drcQuantityColumnName,
  drcWeightColumnName,
  factoryCodeExpression,
  factoryNameExpression,
  lineCountColumnName,
  materialExpression,
  monthExpression,
  provinceExpression,
  provinceLocalExpression,
  quantityColumnName,
  regionExpression,
  sourceToken,
  vendorKeyExpression,
} from "@/src/core/services/dashboard/sql";
import {
  isAdditiveMeasure,
  isTimeDimension,
  measureUnit,
  primaryMeasure,
} from "@/src/core/domain/analysis/builder";
import {
  formatPeriodLabel,
  formatWeekLabel,
  formatWithinYearLabel,
  formatYearLabel,
} from "@/src/core/domain/analysis/datasets";
import { thaiRegionLabel } from "@/src/core/domain/areas/regions";
import { getDictionary } from "@/src/i18n/dictionary";
import { toNumber } from "@/src/lib/formatters";

const date = `\`${documentDateColumnName}\``;

// A dimension's key (what is grouped by) and a label for it, aggregated so
// it can sit beside the key in a GROUP BY. Labels in the page language are
// finished in `labelOf`.
const dimensionSql: Record<
  BuildDimension,
  { key: string; label: (language: LanguageMode) => string }
> = {
  month: { key: monthExpression, label: () => "NULL" },
  // ISO year and week, such as 2025-W07, so weeks sort in time order.
  week: { key: `DATE_FORMAT(${date}, '%x-W%v')`, label: () => "NULL" },
  quarter: {
    key: `CONCAT(YEAR(${date}), '-Q', QUARTER(${date}))`,
    label: () => "NULL",
  },
  year: { key: `CAST(YEAR(${date}) AS CHAR)`, label: () => "NULL" },
  monthOfYear: { key: `LPAD(MONTH(${date}), 2, '0')`, label: () => "NULL" },
  factory: {
    key: factoryCodeExpression,
    label: () => `MIN(${factoryNameExpression})`,
  },
  material: { key: materialExpression, label: () => "NULL" },
  region: { key: regionExpression, label: () => "NULL" },
  province: {
    key: provinceExpression,
    label: (language) =>
      language === "th" ? `MIN(${provinceLocalExpression})` : "NULL",
  },
  district: {
    key: `CONCAT_WS(' / ', ${districtExpression}, ${provinceExpression})`,
    label: (language) =>
      language === "th"
        ? `CONCAT_WS(' / ', MIN(${districtLocalExpression}), MIN(${provinceLocalExpression}))`
        : "NULL",
  },
  vendor: {
    key: vendorKeyExpression,
    label: () => "MIN(NULLIF(TRIM(`Vendor Name`), ''))",
  },
};

// Each measure as a part over a whole, so groups can be added together
// (tons over 1, %DRC as weight over quantity). Distinct vendors cannot be,
// so their "whole" is 0 and they are counted afresh wherever they combine.
const measureSql: Record<BuildMeasure, { part: string; whole: string }> = {
  tons: {
    part: `COALESCE(SUM(\`${quantityColumnName}\`), 0) / 1000`,
    whole: "1",
  },
  drc: {
    part: `SUM(\`${drcWeightColumnName}\`)`,
    whole: `SUM(\`${drcQuantityColumnName}\`)`,
  },
  vendors: { part: `COUNT(DISTINCT ${vendorKeyExpression})`, whole: "0" },
  lines: { part: `SUM(\`${lineCountColumnName}\`)`, whole: "1" },
  // Tons over the days with a purchase; days counted afresh, like vendors.
  tonsPerDay: {
    part: `COALESCE(SUM(\`${quantityColumnName}\`), 0) / 1000`,
    whole: `COUNT(DISTINCT DATE(${date}))`,
  },
  days: { part: `COUNT(DISTINCT DATE(${date}))`, whole: "0" },
};

// Each value's part and whole come back as part0/whole0, part1/whole1, ….
type Row = RowDataPacket & {
  byKey: string | null;
  byLabel: string | null;
  splitKey: string | null;
  splitLabel: string | null;
  [column: `part${number}` | `whole${number}`]: number | string | null;
};

const sumOf = (row: Row, index: number): Sum => ({
  part: toNumber(row[`part${index}`]),
  whole: toNumber(row[`whole${index}`]),
});

type Sum = { part: number; whole: number };

const valueOf = (measure: BuildMeasure, { part, whole }: Sum) =>
  measure === "drc" || measure === "tonsPerDay"
    ? whole
      ? part / whole
      : null
    : part;

const add = (first: Sum, second: Sum): Sum => ({
  part: first.part + second.part,
  whole: first.whole + second.whole,
});

const noSum: Sum = { part: 0, whole: 0 };

// The most lines a split draws; the rest add up to "others" where the
// measure adds up, and are left out where it does not.
const maxSplits = 10;

/**
 * Answers any chart put together in the editor with one grouped query over
 * the (filtered) purchase summary, then shapes the rows into the dataset the
 * chart draws: a ranking for one group of things, a series over time, split
 * by a second group, or several values drawn together.
 */
export class AnalysisBuilderService extends MaterialQueryService {
  constructor(
    filter: ConstructorParameters<typeof MaterialQueryService>[0],
    private readonly language: LanguageMode,
  ) {
    super(filter);
  }

  async load(
    query: AnalysisQuery,
    settings: AnalysisWidgetSettings,
  ): Promise<AnalysisDataset> {
    const by = dimensionSql[query.by];
    const split = query.split ? dimensionSql[query.split] : null;
    const measure = primaryMeasure(query);
    const first = measureSql[measure];
    const valueColumns = query.values
      .map(
        (value, index) =>
          `${measureSql[value.measure].part} AS part${index}, ${measureSql[value.measure].whole} AS whole${index}`,
      )
      .join(", ");
    const [[rows], [[total]], coder] = await Promise.all([
      this.query<Row[]>(`
        SELECT ${by.key} AS byKey, ${by.label(this.language)} AS byLabel,
          ${split ? `${split.key} AS splitKey, ${split.label(this.language)} AS splitLabel,` : "NULL AS splitKey, NULL AS splitLabel,"}
          ${valueColumns}
        FROM ${sourceToken}
        WHERE ${by.key} IS NOT NULL ${split ? `AND ${split.key} IS NOT NULL` : ""}
        GROUP BY byKey${split ? ", splitKey" : ""}
      `),
      // The headline number over everything, as the groups cannot always be
      // added up to it (distinct vendors).
      this.query<Row[]>(`
        SELECT ${first.part} AS part0, ${first.whole} AS whole0
        FROM ${sourceToken}
        WHERE ${by.key} IS NOT NULL
      `),
      ["province", "district"].includes(query.by)
        ? new PurchasingSummaryService(this.filter)
            .getAreaNames()
            .then((names) => AreaCoder.create(names))
            .catch(() => null)
        : Promise.resolve(null),
    ]);
    const summary = total ? valueOf(measure, sumOf(total, 0)) : null;
    const labels = new Map<string, string>();
    const splitLabels = new Map<string, string>();

    rows.forEach((row) => {
      if (row.byKey !== null && !labels.has(row.byKey)) {
        labels.set(row.byKey, this.labelOf(query.by, row.byKey, row.byLabel));
      }
      if (
        row.splitKey !== null &&
        query.split &&
        !splitLabels.has(row.splitKey)
      ) {
        splitLabels.set(
          row.splitKey,
          this.labelOf(query.split, row.splitKey, row.splitLabel),
        );
      }
    });

    // Each group's sums of one value.
    const sums = (pick: (row: Row) => string | null, index: number) => {
      const result = new Map<string, Sum>();

      rows.forEach((row) => {
        const key = pick(row);

        if (key === null) return;
        result.set(key, add(result.get(key) ?? noSum, sumOf(row, index)));
      });

      return result;
    };
    const byTotals = sums((row) => row.byKey, 0);
    const entityCount = byTotals.size;
    // The groups compared, in time order or ranked as the widget asks.
    let keys = [...byTotals.keys()];

    if (isTimeDimension(query.by)) {
      keys.sort();
    } else {
      const value = (key: string) =>
        valueOf(measure, byTotals.get(key)!) ?? -Infinity;

      keys.sort((a, b) =>
        settings.sort === "name"
          ? labels.get(a)!.localeCompare(labels.get(b)!, "th")
          : settings.sort === "asc"
            ? value(a) - value(b)
            : value(b) - value(a),
      );
      keys = keys.slice(0, settings.limit);
    }
    const categories = keys.map((key) => labels.get(key) ?? key);

    if (
      !query.split &&
      query.values.length === 1 &&
      !isTimeDimension(query.by)
    ) {
      return {
        kind: "ranking",
        items: keys.map((key) => {
          const code =
            query.by === "region"
              ? key
              : query.by === "province"
                ? coder?.province(key)
                : query.by === "district"
                  ? coder?.path(key)
                  : undefined;

          return {
            name: labels.get(key) ?? key,
            value: valueOf(measure, byTotals.get(key)!) ?? 0,
            ...(code ? { code } : {}),
          };
        }),
        summary,
        entityCount,
      };
    }
    const t = getDictionary(this.language).analysis;

    if (!query.split) {
      // A line or bars per value, each on its axis in its own unit.
      return {
        kind: "series",
        categories,
        series: query.values.map((value, index) => {
          const totals =
            index === 0 ? byTotals : sums((row) => row.byKey, index);

          return {
            name: t.builder.measures[value.measure],
            data: keys.map((key) =>
              valueOf(value.measure, totals.get(key) ?? noSum),
            ),
            unit: measureUnit[value.measure],
            additive: isAdditiveMeasure(value.measure),
            kind: value.kind,
            right: value.axis === "right",
          };
        }),
        summary,
        entityCount,
      };
    }
    // One line (or stack) per split group, the largest first; over time the
    // widget's limit is how many lines, otherwise at most `maxSplits`.
    const splitTotals = sums((row) => row.splitKey, 0);
    const splitKeys = [...splitTotals.keys()].sort((a, b) =>
      isTimeDimension(query.split)
        ? a.localeCompare(b)
        : (valueOf(measure, splitTotals.get(b)!) ?? 0) -
          (valueOf(measure, splitTotals.get(a)!) ?? 0),
    );
    const shown = splitKeys.slice(
      0,
      isTimeDimension(query.by) ? settings.limit : maxSplits,
    );
    const rest = new Set(splitKeys.slice(shown.length));
    const cells = new Map<string, Sum>();

    rows.forEach((row) => {
      if (row.byKey === null || row.splitKey === null) return;
      const splitKey = rest.has(row.splitKey) ? "\u0000others" : row.splitKey;
      const key = JSON.stringify([row.byKey, splitKey]);

      cells.set(key, add(cells.get(key) ?? noSum, sumOf(row, 0)));
    });
    const withOthers =
      rest.size && isAdditiveMeasure(measure)
        ? [...shown, "\u0000others"]
        : shown;

    return {
      kind: "series",
      categories,
      series: withOthers.map((splitKey) => ({
        name:
          splitKey === "\u0000others"
            ? t.builder.others
            : (splitLabels.get(splitKey) ?? splitKey),
        data: keys.map((key) => {
          const cell = cells.get(JSON.stringify([key, splitKey]));

          return cell ? valueOf(measure, cell) : null;
        }),
      })),
      summary,
      entityCount,
    };
  }

  // A group's name in the page language.
  private labelOf(
    dimension: BuildDimension,
    key: string,
    label: string | null,
  ): string {
    const language = this.language;

    switch (dimension) {
      case "month":
        return formatPeriodLabel(key, "month", language);
      case "week":
        return formatWeekLabel(key, language);
      case "quarter":
        return formatPeriodLabel(key, "quarter", language);
      case "year":
        return formatYearLabel(key, language);
      case "monthOfYear":
        return formatWithinYearLabel(key, language);
      case "factory":
        return label ? `${label} (${key})` : key;
      case "region":
        return thaiRegionLabel(key, language);
      case "province":
      case "district":
        return label || key;
      case "vendor":
        return label ?? key;
      default:
        return key;
    }
  }
}
