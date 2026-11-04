import type { RowDataPacket } from "mysql2";
import type { MaterialDrcSummaryModel } from "@/src/core/models/dashboard/qualityRisk.model";
import type {
  MonthlyFactoryDrcModel,
  MonthlyMaterialDrcModel,
  MonthlyVendorDrcModel,
} from "@/src/core/models/dashboard/monthlyTrend.model";

import {
  sourceToken,
  quantityColumnName,
  documentDateColumnName,
  monthExpression,
  factoryCodeExpression,
  factoryNameExpression,
  vendorKeyExpression,
  vendorNameExpression,
  materialTableName,
  buildDrcLineSource,
  cancelledDrcLineQuery,
  validDrcPredicate,
} from "./sql";
import { MaterialQueryService, getMaterialRevision } from "./materialQuery";

import { dbPool } from "@/src/lib/db";
import { toNumber } from "@/src/lib/formatters";
import { cached } from "@/src/lib/queryCache";

type CancelledLineRow = RowDataPacket & {
  rmss_record_id: number;
};

type MaterialDrcSummaryRow = RowDataPacket & {
  vendorKey?: string | null;
  factoryCode?: string | null;
  factoryName?: string | null;
  materialDescription: string | null;
  name: string | null;
  totalVolumeTon: number | string | null;
  averageDrc: number | string | null;
};

type MonthlyFactoryDrcRow = RowDataPacket & {
  month: string | null;
  factoryCode: string | null;
  factoryName: string | null;
  totalVolumeTon: number | string | null;
  averageDrc: number | string | null;
};

type MonthlyVendorDrcRow = RowDataPacket & {
  month: string | null;
  vendorKey: string | null;
  vendorName: string | null;
  totalVolumeTon: number | string | null;
  averageDrc: number | string | null;
};

type MonthlyMaterialDrcRow = RowDataPacket & {
  month: string | null;
  materialDescription: string | null;
  totalVolumeTon: number | string | null;
  averageDrc: number | string | null;
};

export class DrcSummaryService extends MaterialQueryService {
  // Cancelled lines only change with an import, so they are found once per
  // revision instead of being re-ranked inside every %DRC query.
  protected async getBaseSource() {
    const revision = await getMaterialRevision();
    const cancelledLineIds = await cached(
      `drc-cancelled-lines:${revision}`,
      async () => {
        const [rows] = await dbPool.query<CancelledLineRow[]>(
          cancelledDrcLineQuery,
        );

        return rows.map((row) => Number(row.rmss_record_id));
      },
    );

    return `${buildDrcLineSource(cancelledLineIds)} AS \`${materialTableName}\``;
  }

  async getMaterialDrcByArea(
    area: "province" | "district" | "subdistrict",
    limit = 10,
  ): Promise<MaterialDrcSummaryModel[]> {
    const province = "NULLIF(TRIM(`Province Name`), '')";
    const district = "NULLIF(TRIM(`District Name`), '')";
    const subdistrict = "NULLIF(TRIM(`Origin Name`), '')";
    const fields = {
      province: [province],
      district: [district, province],
      subdistrict: [subdistrict, district, province],
    }[area];
    const areaName =
      fields.length === 1
        ? fields[0]
        : `CONCAT_WS(' / ', ${fields.join(", ")})`;
    const areaKey = `UPPER(${areaName})`;
    const validArea = fields
      .map((field) => `${field} IS NOT NULL`)
      .join(" AND ");
    const [rows] = await this.query<MaterialDrcSummaryRow[]>(
      `
        WITH area_totals AS (
          SELECT
            ${areaKey} AS areaKey,
            MIN(${areaName}) AS areaName,
            SUM(\`${quantityColumnName}\`) / 1000 AS totalVolumeTon
          FROM ${sourceToken}
          WHERE ${validDrcPredicate} AND ${validArea}
          GROUP BY ${areaKey}
          HAVING SUM(\`${quantityColumnName}\`) > 0
          ORDER BY totalVolumeTon DESC, areaKey ASC
          LIMIT ?
        )
        SELECT
          MIN(area_totals.areaName) AS name,
          COALESCE(NULLIF(TRIM(\`Material Description\`), ''), 'N/A') AS materialDescription,
          SUM(\`${quantityColumnName}\`) / 1000 AS totalVolumeTon,
          SUM(lineDrc * \`${quantityColumnName}\`) /
            NULLIF(SUM(\`${quantityColumnName}\`), 0) AS averageDrc
        FROM ${sourceToken}
        INNER JOIN area_totals ON area_totals.areaKey = ${areaKey}
        WHERE ${validDrcPredicate} AND ${validArea}
        GROUP BY area_totals.areaKey, COALESCE(NULLIF(TRIM(\`Material Description\`), ''), 'N/A')
        HAVING SUM(\`${quantityColumnName}\`) > 0
        ORDER BY MAX(area_totals.totalVolumeTon) DESC, name ASC, totalVolumeTon DESC
      `,
      [limit],
    );

    return rows.map((row) => this.mapMaterialDrcSummaryRow(row));
  }

  async getMonthlyDrcByVendor(limit = 10): Promise<MonthlyVendorDrcModel[]> {
    const [rows] = await this.query<MonthlyVendorDrcRow[]>(
      `
        WITH vendor_totals AS (
          SELECT
            ${vendorKeyExpression} AS vendorKey,
            ${vendorNameExpression} AS vendorName,
            SUM(\`${quantityColumnName}\`) / 1000 AS totalVolumeTon
          FROM ${sourceToken}
          WHERE ${validDrcPredicate}
          GROUP BY ${vendorKeyExpression}
          HAVING vendorKey IS NOT NULL AND SUM(\`${quantityColumnName}\`) > 0
          ORDER BY totalVolumeTon DESC, vendorKey ASC
          LIMIT ?
        )
        SELECT
          ${monthExpression} AS month,
          ${vendorKeyExpression} AS vendorKey,
          COALESCE(MIN(vendor_totals.vendorName), ${vendorKeyExpression}) AS vendorName,
          SUM(\`${quantityColumnName}\`) / 1000 AS totalVolumeTon,
          SUM(lineDrc * \`${quantityColumnName}\`) /
            NULLIF(SUM(\`${quantityColumnName}\`), 0) AS averageDrc
        FROM ${sourceToken}
        INNER JOIN vendor_totals
          ON vendor_totals.vendorKey = ${vendorKeyExpression}
        WHERE ${validDrcPredicate}
          AND \`${documentDateColumnName}\` IS NOT NULL
        GROUP BY ${monthExpression}, ${vendorKeyExpression}
        HAVING month IS NOT NULL AND SUM(\`${quantityColumnName}\`) > 0
        ORDER BY month ASC, MAX(vendor_totals.totalVolumeTon) DESC, vendorKey ASC
      `,
      [limit],
    );

    return rows.map((row) => ({
      month: row.month ?? "",
      vendorKey: row.vendorKey ?? "",
      vendorName: row.vendorName ?? row.vendorKey ?? "-",
      totalVolumeTon: toNumber(row.totalVolumeTon),
      averageDrc: toNumber(row.averageDrc),
    }));
  }

  async getMonthlyDrcByMaterial(): Promise<MonthlyMaterialDrcModel[]> {
    const [rows] = await this.query<MonthlyMaterialDrcRow[]>(`
      SELECT
        ${monthExpression} AS month,
        COALESCE(NULLIF(TRIM(\`Material Description\`), ''), 'N/A') AS materialDescription,
        SUM(\`${quantityColumnName}\`) / 1000 AS totalVolumeTon,
        SUM(lineDrc * \`${quantityColumnName}\`) /
          NULLIF(SUM(\`${quantityColumnName}\`), 0) AS averageDrc
      FROM ${sourceToken}
      WHERE ${validDrcPredicate}
        AND \`${documentDateColumnName}\` IS NOT NULL
      GROUP BY ${monthExpression}, COALESCE(NULLIF(TRIM(\`Material Description\`), ''), 'N/A')
      HAVING month IS NOT NULL AND SUM(\`${quantityColumnName}\`) > 0
      ORDER BY month ASC, materialDescription ASC
    `);

    return rows.map((row) => ({
      month: row.month ?? "",
      materialDescription: row.materialDescription ?? "N/A",
      totalVolumeTon: toNumber(row.totalVolumeTon),
      averageDrc: toNumber(row.averageDrc),
    }));
  }

  async getMaterialDrcByVendor(limit = 10): Promise<MaterialDrcSummaryModel[]> {
    const [rows] = await this.query<MaterialDrcSummaryRow[]>(
      `
        WITH vendor_totals AS (
          SELECT
            ${vendorKeyExpression} AS vendorKey,
            ${vendorNameExpression} AS vendorName,
            COALESCE(SUM(\`${quantityColumnName}\`), 0) / 1000 AS totalVolumeTon
          FROM ${sourceToken}
          WHERE ${validDrcPredicate}
          GROUP BY ${vendorKeyExpression}
          HAVING vendorKey IS NOT NULL AND SUM(\`${quantityColumnName}\`) > 0
          ORDER BY totalVolumeTon DESC, vendorKey ASC
          LIMIT ?
        )
        SELECT
          ${vendorKeyExpression} AS vendorKey,
          COALESCE(MIN(vendor_totals.vendorName), ${vendorKeyExpression}) AS name,
          COALESCE(NULLIF(TRIM(\`Material Description\`), ''), 'N/A') AS materialDescription,
          COALESCE(SUM(\`${quantityColumnName}\`), 0) / 1000 AS totalVolumeTon,
          SUM(lineDrc * \`${quantityColumnName}\`) /
            NULLIF(SUM(\`${quantityColumnName}\`), 0) AS averageDrc
        FROM ${sourceToken}
        INNER JOIN vendor_totals
          ON vendor_totals.vendorKey = ${vendorKeyExpression}
        WHERE ${validDrcPredicate}
        GROUP BY ${vendorKeyExpression}, COALESCE(NULLIF(TRIM(\`Material Description\`), ''), 'N/A')
        HAVING SUM(\`${quantityColumnName}\`) > 0
        ORDER BY MAX(vendor_totals.totalVolumeTon) DESC, name ASC, totalVolumeTon DESC
      `,
      [limit],
    );

    return rows.map((row) => this.mapMaterialDrcSummaryRow(row));
  }

  async getMaterialDrcByFactory(): Promise<MaterialDrcSummaryModel[]> {
    const [rows] = await this.query<MaterialDrcSummaryRow[]>(`
      SELECT
        ${factoryCodeExpression} AS factoryCode,
        ${factoryNameExpression} AS factoryName,
        COALESCE(NULLIF(TRIM(\`Material Description\`), ''), 'N/A') AS materialDescription,
        COALESCE(SUM(\`${quantityColumnName}\`), 0) / 1000 AS totalVolumeTon,
        SUM(lineDrc * \`${quantityColumnName}\`) /
          NULLIF(SUM(\`${quantityColumnName}\`), 0) AS averageDrc
      FROM ${sourceToken}
      WHERE ${validDrcPredicate}
      GROUP BY ${factoryCodeExpression}, COALESCE(NULLIF(TRIM(\`Material Description\`), ''), 'N/A')
      HAVING factoryCode IS NOT NULL AND SUM(\`${quantityColumnName}\`) > 0
      ORDER BY factoryCode ASC, totalVolumeTon DESC
    `);

    return rows.map((row) =>
      this.mapMaterialDrcSummaryRow({
        ...row,
        name: this.formatFactoryLabel(
          String(row.factoryCode ?? "N/A"),
          row.factoryName,
        ),
      }),
    );
  }

  async getMonthlyDrcByFactory(): Promise<MonthlyFactoryDrcModel[]> {
    const [rows] = await this.query<MonthlyFactoryDrcRow[]>(`
      SELECT
        ${monthExpression} AS month,
        ${factoryCodeExpression} AS factoryCode,
        ${factoryNameExpression} AS factoryName,
        COALESCE(SUM(\`${quantityColumnName}\`), 0) / 1000 AS totalVolumeTon,
        SUM(lineDrc * \`${quantityColumnName}\`) /
          NULLIF(SUM(\`${quantityColumnName}\`), 0) AS averageDrc
      FROM ${sourceToken}
      WHERE ${validDrcPredicate}
        AND \`${documentDateColumnName}\` IS NOT NULL
      GROUP BY ${monthExpression}, ${factoryCodeExpression}
      HAVING month IS NOT NULL AND factoryCode IS NOT NULL
        AND SUM(\`${quantityColumnName}\`) > 0
      ORDER BY month ASC, factoryCode ASC
    `);

    return rows.map((row) => {
      const factoryCode = row.factoryCode ?? "N/A";

      return {
        month: row.month ?? "",
        factoryCode,
        factoryLabel: this.formatFactoryLabel(factoryCode, row.factoryName),
        totalVolumeTon: toNumber(row.totalVolumeTon),
        averageDrc: toNumber(row.averageDrc),
      };
    });
  }

  private mapMaterialDrcSummaryRow(
    row: MaterialDrcSummaryRow,
  ): MaterialDrcSummaryModel {
    return {
      ...(row.vendorKey ? { vendorKey: row.vendorKey } : {}),
      materialDescription: row.materialDescription ?? "N/A",
      name: row.name ?? "-",
      totalVolumeTon: toNumber(row.totalVolumeTon),
      averageDrc: toNumber(row.averageDrc),
    };
  }
}
