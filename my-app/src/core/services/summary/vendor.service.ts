import type { RowDataPacket } from "mysql2";
import type { MonthlyVendorShareModel } from "@/src/core/models/dashboard/monthlyTrend.model";
import type { TopVendorModel } from "@/src/core/models/dashboard/topVendor.model";
import type { TopVendorByFactoryModel } from "@/src/core/models/dashboard/topVendorByFactory.model";
import type { VendorMaterialVolumeModel } from "@/src/core/models/dashboard/vendorMaterialVolume.model";
import type { VendorMaterialVolumeByFactoryModel } from "@/src/core/models/dashboard/vendorMaterialVolumeByFactory.model";
import type {
  VendorDependencyRiskLevel,
  VendorDependencyRiskModel,
} from "@/src/core/models/dashboard/vendorRisk.model";

import {
  sourceToken,
  quantityColumnName,
  documentDateColumnName,
  monthExpression,
  factoryCodeExpression,
  factoryNameExpression,
  vendorKeyExpression,
  vendorNameExpression,
} from "./sql";
import { MaterialQueryService } from "./materialQuery";

import { toNumber } from "@/src/lib/formatters";

type TopVendorRow = RowDataPacket & {
  vendorKey: string | null;
  vendor: string | null;
  totalVolumeTon: number | string | null;
};

type VendorDependencyRiskRow = RowDataPacket & {
  factoryCode: string | null;
  factoryName: string | null;
  topVendor: string | null;
  topVendorShare: number | string | null;
  topTwoShare: number | string | null;
};

type TopVendorByFactoryRow = RowDataPacket & {
  factoryCode: string | null;
  factoryName: string | null;
  vendor: string | null;
  totalVolumeTon: number | string | null;
  vendorRank: number | string | null;
};

type VendorMaterialVolumeRow = RowDataPacket & {
  vendorKey: string | null;
  vendor: string | null;
  materialDescription: string | null;
  totalVolumeTon: number | string | null;
};

type VendorMaterialVolumeByFactoryRow = RowDataPacket & {
  factoryCode: string | null;
  vendor: string | null;
  materialDescription: string | null;
  totalVolumeTon: number | string | null;
};

type MonthlyVendorShareRow = RowDataPacket & {
  month: string | null;
  factoryCode: string | null;
  factoryName: string | null;
  topVendorShare: number | string | null;
};

export class VendorSummaryService extends MaterialQueryService {
  async getTopVendors(limit = 10): Promise<TopVendorModel[]> {
    const [rows] = await this.query<TopVendorRow[]>(
      `
        SELECT
          ${vendorKeyExpression} AS vendorKey,
          COALESCE(${vendorNameExpression}, ${vendorKeyExpression}) AS vendor,
          COALESCE(SUM(\`${quantityColumnName}\`), 0) / 1000 AS totalVolumeTon
        FROM ${sourceToken}
        GROUP BY ${vendorKeyExpression}
        HAVING vendorKey IS NOT NULL
        ORDER BY totalVolumeTon DESC
        LIMIT ?
      `,
      [limit],
    );

    return rows.map((row, index) => ({
      rank: index + 1,
      vendorKey: row.vendorKey ?? "",
      vendor: row.vendor ?? "-",
      totalVolumeTon: toNumber(row.totalVolumeTon),
    }));
  }

  async getVendorDependencyRisk(): Promise<VendorDependencyRiskModel[]> {
    const [rows] = await this.query<VendorDependencyRiskRow[]>(`
      WITH vendor_volume AS (
        SELECT
          ${factoryCodeExpression} AS factoryCode,
          ${factoryNameExpression} AS factoryName,
          ${vendorKeyExpression} AS vendorKey,
          ${vendorNameExpression} AS vendorName,
          COALESCE(SUM(\`${quantityColumnName}\`), 0) / 1000 AS totalVolumeTon
        FROM ${sourceToken}
        GROUP BY ${factoryCodeExpression}, ${vendorKeyExpression}
        HAVING factoryCode IS NOT NULL AND vendorKey IS NOT NULL
      ),
      ranked_vendor AS (
        SELECT
          factoryCode,
          factoryName,
          COALESCE(vendorName, vendorKey) AS vendor,
          totalVolumeTon,
          ROW_NUMBER() OVER (
            PARTITION BY factoryCode
            ORDER BY totalVolumeTon DESC
          ) AS vendorRank,
          SUM(totalVolumeTon) OVER (PARTITION BY factoryCode) AS factoryTotalVolumeTon
        FROM vendor_volume
      )
      SELECT
        factoryCode,
        MIN(factoryName) AS factoryName,
        MAX(CASE WHEN vendorRank = 1 THEN vendor END) AS topVendor,
        MAX(CASE WHEN vendorRank = 1 THEN totalVolumeTon END) /
          NULLIF(MAX(factoryTotalVolumeTon), 0) * 100 AS topVendorShare,
        SUM(CASE WHEN vendorRank <= 2 THEN totalVolumeTon ELSE 0 END) /
          NULLIF(MAX(factoryTotalVolumeTon), 0) * 100 AS topTwoShare
      FROM ranked_vendor
      GROUP BY factoryCode
      ORDER BY factoryCode ASC
    `);
    // const [rows] = await this.query<VendorDependencyRiskRow[]>(`
    //   WITH vendor_volume AS (
    //     SELECT
    //       ${factoryCodeExpression} AS factoryCode,
    //       ${plantNameExpression} AS factoryName,
    //       ${vendorKeyExpression} AS vendorKey,
    //       ${vendorNameExpression} AS vendorName,
    //       COALESCE(SUM(\`${quantityColumnName}\`), 0) / 1000 AS totalVolumeTon
    //     FROM ${sourceToken}
    //     GROUP BY ${factoryCodeExpression}, ${vendorKeyExpression}
    //     HAVING factoryCode IS NOT NULL AND vendorKey IS NOT NULL
    //   ),
    //   ranked_vendor AS (
    //     SELECT
    //       factoryCode,
    //       factoryName,
    //       COALESCE(vendorName, vendorKey) AS vendor,
    //       totalVolumeTon,
    //       ROW_NUMBER() OVER (
    //         PARTITION BY factoryCode
    //         ORDER BY totalVolumeTon DESC
    //       ) AS vendorRank,
    //       SUM(totalVolumeTon) OVER (PARTITION BY factoryCode) AS factoryTotalVolumeTon
    //     FROM vendor_volume
    //   )
    //   SELECT
    //     factoryCode,
    //     MIN(factoryName) AS factoryName,
    //     MAX(CASE WHEN vendorRank = 1 THEN vendor END) AS topVendor,
    //     MAX(CASE WHEN vendorRank = 1 THEN totalVolumeTon END) /
    //       NULLIF(MAX(factoryTotalVolumeTon), 0) * 100 AS topVendorShare,
    //     SUM(CASE WHEN vendorRank <= 2 THEN totalVolumeTon ELSE 0 END) /
    //       NULLIF(MAX(factoryTotalVolumeTon), 0) * 100 AS topTwoShare
    //   FROM ranked_vendor
    //   GROUP BY factoryCode
    //   ORDER BY factoryCode ASC
    // `);

    return rows.map((row) => {
      const topTwoShare = toNumber(row.topTwoShare);

      return {
        factoryCode: row.factoryCode ?? "N/A",
        factoryLabel: this.formatFactoryLabel(
          row.factoryCode ?? "N/A",
          row.factoryName,
        ),
        topVendor: row.topVendor ?? "-",
        topVendorShare: toNumber(row.topVendorShare),
        topTwoShare,
        riskLevel: this.getRiskLevel(toNumber(row.topVendorShare)),
      };
    });
  }

  async getTopVendorsByFactory(limit = 3): Promise<TopVendorByFactoryModel[]> {
    const [rows] = await this.query<TopVendorByFactoryRow[]>(
      `
        WITH vendor_volume AS (
          SELECT
            ${factoryCodeExpression} AS factoryCode,
            ${factoryNameExpression} AS factoryName,
            ${vendorKeyExpression} AS vendorKey,
            ${vendorNameExpression} AS vendorName,
            COALESCE(SUM(\`${quantityColumnName}\`), 0) / 1000 AS totalVolumeTon
          FROM ${sourceToken}
          GROUP BY ${factoryCodeExpression}, ${vendorKeyExpression}
          HAVING factoryCode IS NOT NULL AND vendorKey IS NOT NULL
        ),
        ranked_vendor AS (
          SELECT
            factoryCode,
            factoryName,
            COALESCE(vendorName, vendorKey) AS vendor,
            totalVolumeTon,
            ROW_NUMBER() OVER (
              PARTITION BY factoryCode
              ORDER BY totalVolumeTon DESC
            ) AS vendorRank
          FROM vendor_volume
        )
        SELECT
          factoryCode,
          factoryName,
          vendor,
          totalVolumeTon,
          vendorRank
        FROM ranked_vendor
        WHERE vendorRank <= ?
        ORDER BY factoryCode ASC, vendorRank ASC
      `,
      [limit],
    );

    return rows.map((row) => ({
      factoryCode: row.factoryCode ?? "N/A",
      factoryLabel: this.formatFactoryLabel(
        row.factoryCode ?? "N/A",
        row.factoryName,
      ),
      vendor: row.vendor ?? "-",
      totalVolumeTon: toNumber(row.totalVolumeTon),
      rank: toNumber(row.vendorRank),
    }));
  }

  async getMaterialVolumeByVendor(): Promise<VendorMaterialVolumeModel[]> {
    const [rows] = await this.query<VendorMaterialVolumeRow[]>(`
      SELECT
        ${vendorKeyExpression} AS vendorKey,
        COALESCE(${vendorNameExpression}, ${vendorKeyExpression}) AS vendor,
        COALESCE(NULLIF(TRIM(\`Material Description\`), ''), 'N/A') AS materialDescription,
        COALESCE(SUM(\`${quantityColumnName}\`), 0) / 1000 AS totalVolumeTon
      FROM ${sourceToken}
      GROUP BY ${vendorKeyExpression}, COALESCE(NULLIF(TRIM(\`Material Description\`), ''), 'N/A')
      HAVING vendorKey IS NOT NULL
      ORDER BY vendor ASC, totalVolumeTon DESC
    `);

    return rows.map((row) => ({
      vendorKey: row.vendorKey ?? "",
      vendor: row.vendor ?? "-",
      materialDescription: row.materialDescription ?? "N/A",
      totalVolumeTon: toNumber(row.totalVolumeTon),
    }));
  }

  async getMaterialVolumeByVendorAndFactory(): Promise<
    VendorMaterialVolumeByFactoryModel[]
  > {
    const [rows] = await this.query<VendorMaterialVolumeByFactoryRow[]>(`
      SELECT
        ${factoryCodeExpression} AS factoryCode,
        COALESCE(${vendorNameExpression}, ${vendorKeyExpression}) AS vendor,
        COALESCE(NULLIF(TRIM(\`Material Description\`), ''), 'N/A') AS materialDescription,
        COALESCE(SUM(\`${quantityColumnName}\`), 0) / 1000 AS totalVolumeTon
      FROM ${sourceToken}
      GROUP BY
        ${factoryCodeExpression},
        ${vendorKeyExpression},
        COALESCE(NULLIF(TRIM(\`Material Description\`), ''), 'N/A')
      HAVING factoryCode IS NOT NULL AND vendor IS NOT NULL
      ORDER BY factoryCode ASC, vendor ASC, totalVolumeTon DESC
    `);

    return rows.map((row) => ({
      factoryCode: row.factoryCode ?? "N/A",
      vendor: row.vendor ?? "-",
      materialDescription: row.materialDescription ?? "N/A",
      totalVolumeTon: toNumber(row.totalVolumeTon),
    }));
  }

  async getMonthlyVendorDependency(): Promise<MonthlyVendorShareModel[]> {
    const [rows] = await this.query<MonthlyVendorShareRow[]>(`
      WITH vendor_volume AS (
        SELECT
          ${monthExpression} AS month,
          ${factoryCodeExpression} AS factoryCode,
          ${factoryNameExpression} AS factoryName,
          ${vendorKeyExpression} AS vendorKey,
          COALESCE(SUM(\`${quantityColumnName}\`), 0) / 1000 AS totalVolumeTon
        FROM ${sourceToken}
        WHERE \`${documentDateColumnName}\` IS NOT NULL
        GROUP BY ${monthExpression}, ${factoryCodeExpression}, ${vendorKeyExpression}
        HAVING month IS NOT NULL AND factoryCode IS NOT NULL AND vendorKey IS NOT NULL
      ),
      ranked_vendor AS (
        SELECT
          month,
          factoryCode,
          factoryName,
          totalVolumeTon,
          ROW_NUMBER() OVER (
            PARTITION BY month, factoryCode
            ORDER BY totalVolumeTon DESC
          ) AS vendorRank,
          SUM(totalVolumeTon) OVER (PARTITION BY month, factoryCode) AS factoryTotalVolumeTon
        FROM vendor_volume
      )
      SELECT
        month,
        factoryCode,
        MIN(factoryName) AS factoryName,
        MAX(CASE WHEN vendorRank = 1 THEN totalVolumeTon END) /
          NULLIF(MAX(factoryTotalVolumeTon), 0) * 100 AS topVendorShare
      FROM ranked_vendor
      GROUP BY month, factoryCode
      ORDER BY month ASC, factoryCode ASC
    `);

    return rows.map((row) => {
      const factoryCode = row.factoryCode ?? "N/A";

      return {
        month: row.month ?? "",
        factoryCode,
        factoryLabel: this.formatFactoryLabel(factoryCode, row.factoryName),
        topVendorShare: toNumber(row.topVendorShare),
      };
    });
  }

  private getRiskLevel(topShare: number): VendorDependencyRiskLevel {
    if (topShare >= 50) {
      return "high";
    }

    if (topShare >= 30) {
      return "medium";
    }

    return "low";
  }
}
