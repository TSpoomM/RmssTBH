import type { RowDataPacket, SqlValue } from "mysql2";
import type {
  DashboardFilter,
  DashboardFilterOptions,
  AreaFilterOption,
} from "@/src/core/models/filter";

import { format } from "mysql2";
import { cache } from "react";

import { rememberedRevision } from "./revisionMemo";
import { ensureMaterialSummary, readMaterialRevision } from "./summaryTables";
import {
  districtExpression,
  districtLocalExpression,
  documentDateColumnName,
  factoryCodeExpression,
  factoryNameExpression,
  materialExpression,
  materialTableName,
  monthExpression,
  provinceExpression,
  provinceLocalExpression,
  sourceToken,
  subdistrictExpression,
  subdistrictLocalExpression,
  summaryTableName,
  vendorKeyExpression,
  vendorNameExpression,
} from "./sql";

import { dbPool } from "@/src/lib/db";
import { cached } from "@/src/lib/queryCache";
import { decodeAreaPath, encodeAreaPath } from "@/src/lib/dashboard/areas";
import { areaNameKey, type AreaNameTable } from "@/src/core/domain/areas/names";
import {
  getProvincesForRegions,
  getThaiRegionForProvince,
  normalizeProvinceName,
  provinceMatchExpression,
  thaiRegions,
} from "@/src/core/domain/areas/regions";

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

// The import batches live in the shared database, so every app instance sees
// a new cache key after an import, deletion or data cleaning (which lowers a
// batch's row count) commits. React deduplicates this check within a server
// render; across requests it is kept a few seconds (revisionMemo.ts).
export const getMaterialRevision = cache(() =>
  rememberedRevision(() => readMaterialRevision(dbPool)),
);

export class MaterialQueryService {
  constructor(protected readonly filter: DashboardFilter = {}) {}

  /**
   * Runs `sql`, with each `sourceToken` in it replaced by the filtered
   * source. `sql` takes `params` first, while it holds only the caller's own
   * `?` placeholders; the source, with the filter's values already escaped
   * in, goes in after. The result is sent whole, never formatted again, so a
   * `?` inside any value stays text.
   */
  protected async query<T extends RowDataPacket[]>(
    sql: string,
    params: unknown[] = [],
  ) {
    // Such a value, once escaped, would have the source put inside it.
    if (
      params.some(
        (param) => typeof param === "string" && param.includes(sourceToken),
      )
    ) {
      throw new Error("A query value holds the source token");
    }
    const source = await this.getFilteredSource();
    // The same values `dbPool.query` took before, escaped the same way.
    const finalSql = format(sql, params as SqlValue[])
      .split(sourceToken)
      .join(source);
    const revision = await getMaterialRevision();

    return cached(JSON.stringify([revision, finalSql]), async () => {
      await ensureMaterialSummary(revision);

      return dbPool.query<T>(finalSql);
    });
  }

  // The rows the dashboard filter applies to: the summary, whose key columns
  // match the purchase lines. A service may swap in other rows.
  protected async getBaseSource() {
    return `\`${summaryTableName}\``;
  }

  /** The base source narrowed to the dashboard filter, values included. */
  protected async getFilteredSource(): Promise<string> {
    const conditions: string[] = [];
    const sourceParams: string[] = [];
    const {
      factoryCodes,
      materialDescriptions,
      vendors,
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

    if (vendors?.length) {
      conditions.push(
        `${vendorKeyExpression} IN (${vendors.map(() => "?").join(", ")})`,
      );
      sourceParams.push(...vendors);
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

    if (conditions.length === 0) return baseSource;
    // Escaped as mysql2 escapes a query's values. Only the conditions are
    // formatted, so a `?` in the base source is never taken for a value.
    const where = format(conditions.join(" AND "), sourceParams);

    return `(SELECT * FROM ${baseSource} WHERE ${where}) AS \`${materialTableName}\``;
  }

  // The Thai name of every area, by its English names; see `AreaNamer`.
  // Like the options, it ignores the active filter.
  async getAreaNames(): Promise<AreaNameTable> {
    const revision = await getMaterialRevision();

    return cached(`area-names:${revision}`, async () => {
      await ensureMaterialSummary(revision);
      const [rows] = await dbPool.query<AreaOptionRow[]>(`
        SELECT DISTINCT
          ${provinceExpression} AS province,
          ${provinceLocalExpression} AS provinceLocal,
          ${districtExpression} AS district,
          ${districtLocalExpression} AS districtLocal,
          ${subdistrictExpression} AS subdistrict,
          ${subdistrictLocalExpression} AS subdistrictLocal
        FROM \`${summaryTableName}\`
        WHERE ${provinceExpression} IS NOT NULL
      `);
      const table: AreaNameTable = {
        provinces: {},
        districts: {},
        subdistricts: {},
      };

      rows.forEach((row) => {
        if (row.provinceLocal) {
          table.provinces[areaNameKey(row.province)] = row.provinceLocal;
        }
        if (row.district && row.districtLocal) {
          table.districts[areaNameKey(row.province, row.district)] =
            row.districtLocal;
        }
        if (row.district && row.subdistrict && row.subdistrictLocal) {
          table.subdistricts[
            areaNameKey(row.province, row.district, row.subdistrict)
          ] = row.subdistrictLocal;
        }
      });

      return table;
    });
  }

  // Options ignore the active filter, but change when import batches change.
  async getFilterOptions(): Promise<DashboardFilterOptions> {
    const revision = await getMaterialRevision();

    return cached(
      `filter-options-with-vendors-regions-local-areas-and-date-range:${revision}`,
      async () => {
        await ensureMaterialSummary(revision);

        return this.loadFilterOptions();
      },
    );
  }

  // Read from the summary, which keeps every value of these columns.
  private async loadFilterOptions(): Promise<DashboardFilterOptions> {
    const factoryQuery = dbPool.query<FilterOptionRow[]>(`
      SELECT
        ${factoryCodeExpression} AS value,
        MIN(${factoryNameExpression}) AS label
      FROM \`${summaryTableName}\`
      GROUP BY ${factoryCodeExpression}
      HAVING value IS NOT NULL
      ORDER BY value ASC
    `);
    const materialQuery = dbPool.query<FilterOptionRow[]>(`
      SELECT ${materialExpression} AS value, NULL AS label
      FROM \`${summaryTableName}\`
      GROUP BY ${materialExpression}
      ORDER BY value ASC
    `);
    const vendorQuery = dbPool.query<FilterOptionRow[]>(`
      SELECT
        ${vendorKeyExpression} AS value,
        ${vendorNameExpression} AS label
      FROM \`${summaryTableName}\`
      GROUP BY ${vendorKeyExpression}
      HAVING value IS NOT NULL
    `);
    const areaQuery = dbPool.query<AreaOptionRow[]>(`
      SELECT DISTINCT
        ${provinceExpression} AS province,
        ${provinceLocalExpression} AS provinceLocal,
        ${districtExpression} AS district,
        ${districtLocalExpression} AS districtLocal,
        ${subdistrictExpression} AS subdistrict,
        ${subdistrictLocalExpression} AS subdistrictLocal
      FROM \`${summaryTableName}\`
      WHERE ${provinceExpression} IS NOT NULL
      ORDER BY province ASC, district ASC, subdistrict ASC
    `);
    const monthQuery = dbPool.query<FilterOptionRow[]>(`
      SELECT DISTINCT ${monthExpression} AS value, NULL AS label
      FROM \`${summaryTableName}\`
      WHERE \`${documentDateColumnName}\` IS NOT NULL
      ORDER BY value ASC
    `);
    const dateRangeQuery = dbPool.query<DateRangeRow[]>(`
      SELECT
        DATE_FORMAT(MIN(\`${documentDateColumnName}\`), '%Y-%m-%d') AS firstDate,
        DATE_FORMAT(MAX(\`${documentDateColumnName}\`), '%Y-%m-%d') AS lastDate
      FROM \`${summaryTableName}\`
    `);
    const [
      [factoryRows],
      [materialRows],
      [vendorRows],
      [areaRows],
      [monthRows],
      [dateRangeRows],
    ] = await Promise.all([
      factoryQuery,
      materialQuery,
      vendorQuery,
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
      vendors: vendorRows
        .map((row) => ({
          value: row.value ?? "",
          label: row.label ?? row.value ?? "",
        }))
        .sort((first, second) => first.label.localeCompare(second.label, "th")),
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
