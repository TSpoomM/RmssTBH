import type { RowDataPacket } from "mysql2";
import type {
  DashboardFilter,
  DashboardFilterOptions,
} from "@/src/core/models/dashboard/dashboardFilter.model";
import { dbPool } from "@/src/lib/db";
import { cached } from "@/src/lib/queryCache";
import { decodeAreaPath, encodeAreaPath } from "@/src/lib/areaFilter";
import {
  materialTableName,
  sourceToken,
  postingDateColumnName,
  monthExpression,
  factoryCodeExpression,
  factoryNameExpression,
  materialExpression,
  provinceExpression,
  districtExpression,
  subdistrictExpression,
} from "./sql";

type FilterOptionRow = RowDataPacket & {
  value: string | null;
  label: string | null;
};

type DateRangeRow = RowDataPacket & {
  firstDate: string | null;
  lastDate: string | null;
};

type AreaOptionRow = RowDataPacket & {
  province: string | null;
  district: string | null;
  subdistrict: string | null;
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
    const { factoryCodes, materialDescriptions, provinces, districts, subdistricts, fromDate, toDate } =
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

    if (provinces?.length) {
      conditions.push(`${provinceExpression} IN (${provinces.map(() => "?").join(", ")})`);
      sourceParams.push(...provinces);
    }

    const districtPaths = districts?.map((value) => decodeAreaPath(value, 2)).filter(
      (path): path is string[] => path !== null,
    ) ?? [];
    if (districtPaths.length) {
      conditions.push(`(${provinceExpression}, ${districtExpression}) IN (${districtPaths.map(() => "(?, ?)").join(", ")})`);
      sourceParams.push(...districtPaths.flat());
    }

    const subdistrictPaths = subdistricts?.map((value) => decodeAreaPath(value, 3)).filter(
      (path): path is string[] => path !== null,
    ) ?? [];
    if (subdistrictPaths.length) {
      conditions.push(`(${provinceExpression}, ${districtExpression}, ${subdistrictExpression}) IN (${subdistrictPaths.map(() => "(?, ?, ?)").join(", ")})`);
      sourceParams.push(...subdistrictPaths.flat());
    }

    if (fromDate) {
      conditions.push(`\`${postingDateColumnName}\` >= ?`);
      sourceParams.push(fromDate);
    }

    if (toDate) {
      conditions.push(
        `\`${postingDateColumnName}\` < DATE_ADD(?, INTERVAL 1 DAY)`,
      );
      sourceParams.push(toDate);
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
    return cached("filter-options-with-areas-and-date-range", () => this.loadFilterOptions());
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
    const areaQuery = dbPool.query<AreaOptionRow[]>(`
      SELECT DISTINCT
        ${provinceExpression} AS province,
        ${districtExpression} AS district,
        ${subdistrictExpression} AS subdistrict
      FROM \`${materialTableName}\`
      WHERE ${provinceExpression} IS NOT NULL
      ORDER BY province ASC, district ASC, subdistrict ASC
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
    const [[factoryRows], [materialRows], [areaRows], [monthRows], [dateRangeRows]] = await Promise.all([
      factoryQuery,
      materialQuery,
      areaQuery,
      monthQuery,
      dateRangeQuery,
    ]);

    const provinces = new Set<string>();
    const districts = new Map<string, string>();
    const subdistricts = new Map<string, string>();
    areaRows.forEach(({ province, district, subdistrict }) => {
      if (!province) return;
      provinces.add(province);
      if (!district) return;
      districts.set(encodeAreaPath([province, district]), `${district} — ${province}`);
      if (!subdistrict) return;
      subdistricts.set(
        encodeAreaPath([province, district, subdistrict]),
        `${subdistrict} — ${district} — ${province}`,
      );
    });

    return {
      factories: factoryRows.map((row) => ({
        value: row.value ?? "",
        label: this.formatFactoryLabel(row.value ?? "", row.label),
      })),
      materials: materialRows
        .map((row) => row.value ?? "N/A")
        .sort((first, second) => first.localeCompare(second, "th")),
      provinces: [...provinces].sort((first, second) => first.localeCompare(second, "th")),
      districts: [...districts].map(([value, label]) => ({ value, label })),
      subdistricts: [...subdistricts].map(([value, label]) => ({ value, label })),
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
