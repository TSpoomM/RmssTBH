import type { RowDataPacket } from "mysql2";
import type {
  DashboardFilter,
  DashboardFilterOptions,
  AreaFilterOption,
} from "@/src/core/models/dashboard/dashboardFilter.model";

import { cache } from "react";

import {
  materialTableName,
  sourceToken,
  documentDateColumnName,
  monthExpression,
  factoryCodeExpression,
  factoryNameExpression,
  materialExpression,
  provinceExpression,
  districtExpression,
  subdistrictExpression,
} from "./sql";

import { dbPool } from "@/src/lib/db";
import { cached } from "@/src/lib/queryCache";
import { decodeAreaPath, encodeAreaPath } from "@/src/lib/areaFilter";
import {
  getProvincesForRegions,
  getThaiRegionForProvince,
  normalizeProvinceName,
  provinceMatchExpression,
  thaiRegions,
} from "@/src/lib/thaiRegions";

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
  provinceLocal: string | null;
  district: string | null;
  districtLocal: string | null;
  subdistrict: string | null;
  subdistrictLocal: string | null;
};

type RevisionRow = RowDataPacket & {
  batchCount: number | string;
  latestBatchId: number | string;
  batchIdSum: number | string;
  rowCountSum: number | string;
};

// The import batches live in the shared database, so every app instance sees
// a new cache key after an import, deletion or data cleaning (which lowers a
// batch's row count) commits. React deduplicates this
// check within a server render while each new request reads the current value.
export const getMaterialRevision = cache(async () => {
  const [[row]] = await dbPool.query<RevisionRow[]>(`
    SELECT COUNT(*) AS batchCount,
      COALESCE(MAX(id), 0) AS latestBatchId,
      COALESCE(SUM(id), 0) AS batchIdSum,
      COALESCE(SUM(row_count), 0) AS rowCountSum
    FROM tb_material_imports
  `);

  return `${row.batchCount}:${row.latestBatchId}:${row.batchIdSum}:${row.rowCountSum}`;
});

export class MaterialQueryService {
  constructor(protected readonly filter: DashboardFilter = {}) {}

  protected async query<T extends RowDataPacket[]>(
    sql: string,
    params: unknown[] = [],
  ) {
    const { source, sourceParams } = await this.getFilteredSource();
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

    const revision = await getMaterialRevision();

    return cached(JSON.stringify([revision, finalSql, orderedParams]), () =>
      dbPool.query<T>(finalSql, orderedParams),
    );
  }

  // The rows the dashboard filter applies to; a service may swap in derived rows.
  protected async getBaseSource() {
    return `\`${materialTableName}\``;
  }

  protected async getFilteredSource() {
    const conditions: string[] = [];
    const sourceParams: string[] = [];
    const {
      factoryCodes,
      materialDescriptions,
      regions,
      provinces,
      districts,
      subdistricts,
      fromDate,
      toDate,
    } = this.filter;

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

    if (regions?.length) {
      const regionProvinces = getProvincesForRegions(regions).map(
        normalizeProvinceName,
      );

      conditions.push(
        regionProvinces.length
          ? `${provinceMatchExpression(provinceExpression)} IN (${regionProvinces.map(() => "?").join(", ")})`
          : "1 = 0",
      );
      sourceParams.push(...regionProvinces);
    }

    if (provinces?.length) {
      conditions.push(
        `${provinceExpression} IN (${provinces.map(() => "?").join(", ")})`,
      );
      sourceParams.push(...provinces);
    }

    const districtPaths =
      districts
        ?.map((value) => decodeAreaPath(value, 2))
        .filter((path): path is string[] => path !== null) ?? [];

    if (districtPaths.length) {
      conditions.push(
        `(${provinceExpression}, ${districtExpression}) IN (${districtPaths.map(() => "(?, ?)").join(", ")})`,
      );
      sourceParams.push(...districtPaths.flat());
    }

    const subdistrictPaths =
      subdistricts
        ?.map((value) => decodeAreaPath(value, 3))
        .filter((path): path is string[] => path !== null) ?? [];

    if (subdistrictPaths.length) {
      conditions.push(
        `(${provinceExpression}, ${districtExpression}, ${subdistrictExpression}) IN (${subdistrictPaths.map(() => "(?, ?, ?)").join(", ")})`,
      );
      sourceParams.push(...subdistrictPaths.flat());
    }

    if (fromDate) {
      conditions.push(`\`${documentDateColumnName}\` >= ?`);
      sourceParams.push(fromDate);
    }

    if (toDate) {
      conditions.push(
        `\`${documentDateColumnName}\` < DATE_ADD(?, INTERVAL 1 DAY)`,
      );
      sourceParams.push(toDate);
    }

    const baseSource = await this.getBaseSource();

    if (conditions.length === 0) {
      return { source: baseSource, sourceParams };
    }

    return {
      source: `(SELECT * FROM ${baseSource} WHERE ${conditions.join(" AND ")}) AS \`${materialTableName}\``,
      sourceParams,
    };
  }

  // Options ignore the active filter, but change when import batches change.
  async getFilterOptions(): Promise<DashboardFilterOptions> {
    const revision = await getMaterialRevision();

    return cached(
      `filter-options-with-regions-and-local-areas-and-document-date-range:${revision}`,
      () => this.loadFilterOptions(),
    );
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
        NULLIF(TRIM(\`Province Name Local\`), '') AS provinceLocal,
        ${districtExpression} AS district,
        NULLIF(TRIM(\`District Name Local\`), '') AS districtLocal,
        ${subdistrictExpression} AS subdistrict,
        NULLIF(TRIM(\`Origin Name Local\`), '') AS subdistrictLocal
      FROM \`${materialTableName}\`
      WHERE ${provinceExpression} IS NOT NULL
      ORDER BY province ASC, district ASC, subdistrict ASC
    `);
    const monthQuery = dbPool.query<FilterOptionRow[]>(`
      SELECT DISTINCT ${monthExpression} AS value, NULL AS label
      FROM \`${materialTableName}\`
      WHERE \`${documentDateColumnName}\` IS NOT NULL
      ORDER BY value ASC
    `);
    const dateRangeQuery = dbPool.query<DateRangeRow[]>(`
      SELECT
        DATE_FORMAT(MIN(\`${documentDateColumnName}\`), '%Y-%m-%d') AS firstDate,
        DATE_FORMAT(MAX(\`${documentDateColumnName}\`), '%Y-%m-%d') AS lastDate
      FROM \`${materialTableName}\`
    `);
    const [
      [factoryRows],
      [materialRows],
      [areaRows],
      [monthRows],
      [dateRangeRows],
    ] = await Promise.all([
      factoryQuery,
      materialQuery,
      areaQuery,
      monthQuery,
      dateRangeQuery,
    ]);

    const provinces = new Map<string, AreaFilterOption>();
    const districts = new Map<string, AreaFilterOption>();
    const subdistricts = new Map<string, AreaFilterOption>();

    areaRows.forEach(
      ({
        province,
        provinceLocal,
        district,
        districtLocal,
        subdistrict,
        subdistrictLocal,
      }) => {
        if (!province) return;
        const localProvince = provinceLocal || province;

        if (!provinces.has(province) || provinceLocal) {
          provinces.set(province, {
            value: province,
            label: province,
            localLabel: localProvince,
          });
        }
        if (!district) return;
        const districtValue = encodeAreaPath([province, district]);

        if (!districts.has(districtValue) || districtLocal) {
          districts.set(districtValue, {
            value: districtValue,
            label: `${district} — ${province}`,
            localLabel: `${districtLocal || district} — ${localProvince}`,
          });
        }
        if (!subdistrict) return;
        const subdistrictValue = encodeAreaPath([
          province,
          district,
          subdistrict,
        ]);

        if (!subdistricts.has(subdistrictValue) || subdistrictLocal) {
          subdistricts.set(subdistrictValue, {
            value: subdistrictValue,
            label: `${subdistrict} — ${district} — ${province}`,
            localLabel: `${subdistrictLocal || subdistrict} — ${districtLocal || district} — ${localProvince}`,
          });
        }
      },
    );

    return {
      factories: factoryRows.map((row) => ({
        value: row.value ?? "",
        label: this.formatFactoryLabel(row.value ?? "", row.label),
      })),
      materials: materialRows
        .map((row) => row.value ?? "N/A")
        .sort((first, second) => first.localeCompare(second, "th")),
      regions: thaiRegions
        .filter((region) =>
          [...provinces.keys()].some(
            (province) => getThaiRegionForProvince(province) === region.value,
          ),
        )
        .map(({ value, label, localLabel }) => ({ value, label, localLabel })),
      provinces: [...provinces.values()].sort((first, second) =>
        first.label.localeCompare(second.label, "en"),
      ),
      districts: [...districts.values()],
      subdistricts: [...subdistricts.values()],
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
