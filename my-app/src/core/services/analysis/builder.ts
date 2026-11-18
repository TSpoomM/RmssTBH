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
} from "@/src/core/domain/analysis/builder";
import {
  formatPeriodLabel,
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
};

type Row = RowDataPacket & {
  byKey: string | null;
  byLabel: string | null;
  splitKey: string | null;
  splitLabel: string | null;
  part1: number | string | null;
  whole1: number | string | null;
  part2: number | string | null;
  whole2: number | string | null;
};

type Sum = { part: number; whole: number };

const valueOf = (measure: BuildMeasure, { part, whole }: Sum) =>
  measure === "drc" ? (whole ? part / whole : null) : part;

const add = (first: Sum, second: Sum): Sum => ({
  part: first.part + second.part,
  whole: first.whole + second.whole,
});

const zero: Sum = { part: 0, whole: 0 };

// The most lines a split draws; the rest add up to "others" where the
// measure adds up, and are left out where it does not.
const maxSplits = 10;

/**
 * Answers any chart put together in the editor with one grouped query over
 * the (filtered) purchase summary, then shapes the rows into the dataset the
 * chart draws: a ranking for one group of things, a series over time, split
 * or with a second value.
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
    const first = measureSql[query.measure];
    const second = query.measure2 ? measureSql[query.measure2] : null;
    const [[rows], [[total]], coder] = await Promise.all([
      this.query<Row[]>(`
        SELECT ${by.key} AS byKey, ${by.label(this.language)} AS byLabel,
          ${split ? `${split.key} AS splitKey, ${split.label(this.language)} AS splitLabel,` : "NULL AS splitKey, NULL AS splitLabel,"}
          ${first.part} AS part1, ${first.whole} AS whole1,
          ${second ? `${second.part} AS part2, ${second.whole} AS whole2` : "NULL AS part2, NULL AS whole2"}
        FROM ${sourceToken}
        WHERE ${by.key} IS NOT NULL ${split ? `AND ${split.key} IS NOT NULL` : ""}
        GROUP BY byKey${split ? ", splitKey" : ""}
      `),
      // The headline number over everything, as the groups cannot always be
      // added up to it (distinct vendors).
      this.query<Row[]>(`
        SELECT ${first.part} AS part1, ${first.whole} AS whole1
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
    const summary = valueOf(query.measure, {
      part: toNumber(total?.part1),
      whole: toNumber(total?.whole1),
    });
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

    // Each group's sums by measure.
    const sums = (pick: (row: Row) => string | null, measure: 1 | 2) => {
      const result = new Map<string, Sum>();

      rows.forEach((row) => {
        const key = pick(row);

        if (key === null) return;
        result.set(
          key,
          add(result.get(key) ?? zero, {
            part: toNumber(measure === 1 ? row.part1 : row.part2),
            whole: toNumber(measure === 1 ? row.whole1 : row.whole2),
          }),
        );
      });

      return result;
    };
    const byTotals = sums((row) => row.byKey, 1);
    const entityCount = byTotals.size;
    // The groups compared, in time order or ranked as the widget asks.
    let keys = [...byTotals.keys()];

    if (isTimeDimension(query.by)) {
      keys.sort();
    } else {
      const value = (key: string) =>
        valueOf(query.measure, byTotals.get(key)!) ?? -Infinity;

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

    if (!query.split && !query.measure2 && !isTimeDimension(query.by)) {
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
            value: valueOf(query.measure, byTotals.get(key)!) ?? 0,
            ...(code ? { code } : {}),
          };
        }),
        summary,
        entityCount,
      };
    }
    const t = getDictionary(this.language).analysis;

    if (query.measure2) {
      const secondTotals = sums((row) => row.byKey, 2);

      return {
        kind: "series",
        categories,
        series: [
          {
            name: t.builder.measures[query.measure],
            data: keys.map((key) => valueOf(query.measure, byTotals.get(key)!)),
          },
          {
            name: t.builder.measures[query.measure2],
            data: keys.map((key) =>
              valueOf(query.measure2!, secondTotals.get(key) ?? zero),
            ),
            unit: measureUnit[query.measure2],
            right: true,
          },
        ],
        summary,
        entityCount,
      };
    }
    if (!query.split) {
      return {
        kind: "series",
        categories,
        series: [
          {
            name: t.builder.measures[query.measure],
            data: keys.map((key) => valueOf(query.measure, byTotals.get(key)!)),
          },
        ],
        summary,
        entityCount,
      };
    }
    // One line (or stack) per split group, the largest first; over time the
    // widget's limit is how many lines, otherwise at most `maxSplits`.
    const splitTotals = sums((row) => row.splitKey, 1);
    const splitKeys = [...splitTotals.keys()].sort((a, b) =>
      isTimeDimension(query.split)
        ? a.localeCompare(b)
        : (valueOf(query.measure, splitTotals.get(b)!) ?? 0) -
          (valueOf(query.measure, splitTotals.get(a)!) ?? 0),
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

      cells.set(
        key,
        add(cells.get(key) ?? zero, {
          part: toNumber(row.part1),
          whole: toNumber(row.whole1),
        }),
      );
    });
    const withOthers =
      rest.size && isAdditiveMeasure(query.measure)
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

          return cell ? valueOf(query.measure, cell) : null;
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
