import type { RowDataPacket } from "mysql2";
import type {
  DashboardFilter,
  DashboardFilterOptions,
} from "@/src/core/models/dashboard/dashboardFilter.model";
import { dbPool } from "@/src/lib/db";
import {
  materialTableName,
  sourceToken,
  quantityColumnName,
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

    return dbPool.query<T>(segments.join(source), orderedParams);
  }

  protected getFilteredSource() {
    const conditions: string[] = [];
    const sourceParams: string[] = [];
    const { factoryCode, materialDescription, fromMonth, toMonth } =
      this.filter;

    if (factoryCode) {
      conditions.push(`${factoryCodeExpression} = ?`);
      sourceParams.push(factoryCode);
    }

    if (materialDescription) {
      conditions.push(`${materialExpression} = ?`);
      sourceParams.push(materialDescription);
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

  async getFilterOptions(): Promise<DashboardFilterOptions> {
    const [factoryRows] = await dbPool.query<FilterOptionRow[]>(`
      SELECT
        ${factoryCodeExpression} AS value,
        MIN(${factoryNameExpression}) AS label
      FROM \`${materialTableName}\`
      GROUP BY ${factoryCodeExpression}
      HAVING value IS NOT NULL
      ORDER BY value ASC
    `);
    const [materialRows] = await dbPool.query<FilterOptionRow[]>(`
      SELECT ${materialExpression} AS value, NULL AS label
      FROM \`${materialTableName}\`
      GROUP BY ${materialExpression}
      ORDER BY SUM(\`${quantityColumnName}\`) DESC
    `);
    const [monthRows] = await dbPool.query<FilterOptionRow[]>(`
      SELECT DISTINCT ${monthExpression} AS value, NULL AS label
      FROM \`${materialTableName}\`
      WHERE \`${postingDateColumnName}\` IS NOT NULL
      ORDER BY value ASC
    `);

    return {
      factories: factoryRows.map((row) => ({
        value: row.value ?? "",
        label: this.formatFactoryLabel(row.value ?? "", row.label),
      })),
      materials: materialRows.map((row) => row.value ?? "N/A"),
      months: monthRows.map((row) => row.value ?? "").filter(Boolean),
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
