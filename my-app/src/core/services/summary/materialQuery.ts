import type { RowDataPacket } from "mysql2";
import type {
  DashboardFilter,
  DashboardFilterOptions,
} from "@/src/core/models/dashboard/dashboardFilter.model";
import { dbPool } from "@/src/lib/db";
import { cached } from "@/src/lib/queryCache";
import {
  materialTableName,
  sourceToken,
  postingDateColumnName,
  monthExpression,
  factoryCodeExpression,
  factoryNameExpression,
  materialExpression,
} from "./sql";

type FilterOptionRow = RowDataPacket & {
  value: string | null;
  label: string | null;
};

type DateRangeRow = RowDataPacket & {
  firstDate: string | null;
  lastDate: string | null;
};

export class MaterialQueryService {
  constructor(protected readonly filter: DashboardFilter = {}) {}

  protected async query<T extends RowDataPacket[]>(
    sql: string,
    params: unknown[] = [],
  ) {
    const { source, sourceParams } = this.getFilteredSource();
    const segments = sql.split(sourceToken);
    const orderedParams: unknown[] = [];
    let paramIndex = 0;

    segments.forEach((segment, index) => {
      const placeholderCount = (segment.match(/\?/g) ?? []).length;

      orderedParams.push(
        ...params.slice(paramIndex, paramIndex + placeholderCount),
      );
      paramIndex += placeholderCount;

      if (index < segments.length - 1) {
        orderedParams.push(...sourceParams);
      }
    });

    const finalSql = segments.join(source);

    return cached(JSON.stringify([finalSql, orderedParams]), () =>
      dbPool.query<T>(finalSql, orderedParams),
    );
  }

  protected getFilteredSource() {
    const conditions: string[] = [];
    const sourceParams: string[] = [];
    const { factoryCodes, materialDescriptions, fromMonth, toMonth } =
      this.filter;

    if (factoryCodes?.length) {
      conditions.push(
        `${factoryCodeExpression} IN (${factoryCodes.map(() => "?").join(", ")})`,
      );
      sourceParams.push(...factoryCodes);
    }

    if (materialDescriptions?.length) {
      conditions.push(
        `${materialExpression} IN (${materialDescriptions.map(() => "?").join(", ")})`,
      );
      sourceParams.push(...materialDescriptions);
    }

    if (fromMonth) {
      conditions.push(`\`${postingDateColumnName}\` >= ?`);
      sourceParams.push(`${fromMonth}-01`);
    }

    if (toMonth) {
      conditions.push(
        `\`${postingDateColumnName}\` < DATE_ADD(?, INTERVAL 1 MONTH)`,
      );
      sourceParams.push(`${toMonth}-01`);
    }

    if (conditions.length === 0) {
      return { source: `\`${materialTableName}\``, sourceParams };
    }

    return {
      source: `(SELECT * FROM \`${materialTableName}\` WHERE ${conditions.join(" AND ")}) AS \`${materialTableName}\``,
      sourceParams,
    };
  }

  // Options ignore the active filter, so they are shared by every page and
  // request instead of re-scanning the table on each filter change.
  getFilterOptions(): Promise<DashboardFilterOptions> {
    return cached("filter-options-with-date-range", () => this.loadFilterOptions());
  }

  private async loadFilterOptions(): Promise<DashboardFilterOptions> {
    const factoryQuery = dbPool.query<FilterOptionRow[]>(`
      SELECT
        ${factoryCodeExpression} AS value,
        MIN(${factoryNameExpression}) AS label
      FROM \`${materialTableName}\`
      GROUP BY ${factoryCodeExpression}
      HAVING value IS NOT NULL
      ORDER BY value ASC
    `);
    const materialQuery = dbPool.query<FilterOptionRow[]>(`
      SELECT ${materialExpression} AS value, NULL AS label
      FROM \`${materialTableName}\`
      GROUP BY ${materialExpression}
      ORDER BY value ASC
    `);
    const monthQuery = dbPool.query<FilterOptionRow[]>(`
      SELECT DISTINCT ${monthExpression} AS value, NULL AS label
      FROM \`${materialTableName}\`
      WHERE \`${postingDateColumnName}\` IS NOT NULL
      ORDER BY value ASC
    `);
    const dateRangeQuery = dbPool.query<DateRangeRow[]>(`
      SELECT
        DATE_FORMAT(MIN(\`${postingDateColumnName}\`), '%Y-%m-%d') AS firstDate,
        DATE_FORMAT(MAX(\`${postingDateColumnName}\`), '%Y-%m-%d') AS lastDate
      FROM \`${materialTableName}\`
    `);
    const [[factoryRows], [materialRows], [monthRows], [dateRangeRows]] = await Promise.all([
      factoryQuery,
      materialQuery,
      monthQuery,
      dateRangeQuery,
    ]);

    return {
      factories: factoryRows.map((row) => ({
        value: row.value ?? "",
        label: this.formatFactoryLabel(row.value ?? "", row.label),
      })),
      materials: materialRows
        .map((row) => row.value ?? "N/A")
        .sort((first, second) => first.localeCompare(second, "th")),
      months: monthRows.map((row) => row.value ?? "").filter(Boolean),
      dateRange: {
        firstDate: dateRangeRows[0]?.firstDate ?? null,
        lastDate: dateRangeRows[0]?.lastDate ?? null,
      },
    };
  }

  protected formatFactoryLabel(
    factoryCode: string,
    factoryName?: string | null,
  ) {
    const normalizedFactoryName = factoryName?.trim();

    return normalizedFactoryName
      ? `${normalizedFactoryName} (${factoryCode})`
      : factoryCode;
  }
}
