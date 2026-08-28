import type { RowDataPacket } from "mysql2";
import { DashboardStatModel } from "@/src/core/models/dashboard/dashboard-stat.model";
import type {
  MaterialDrcSummaryModel,
  MaterialQualityRiskModel,
} from "@/src/core/models/dashboard/material-quality-risk.model";
import type { MonthlyPurchaseVolumeModel } from "@/src/core/models/dashboard/monthly-purchase-volume.model";
import type { ProvinceSourceVolumeModel } from "@/src/core/models/dashboard/province-source-volume.model";
import type { PurchaseVolumeByFactoryModel } from "@/src/core/models/dashboard/purchase-volume-by-factory.model";
import type { TopVendorModel } from "@/src/core/models/dashboard/top-vendor.model";
import type {
  VendorDependencyRiskLevel,
  VendorDependencyRiskModel,
} from "@/src/core/models/dashboard/vendor-dependency-risk.model";
import { dbPool } from "@/src/lib/db";
import {
  decimalFormatter,
  integerFormatter,
  toNumber,
} from "@/src/lib/formatters";

const materialTableName = "tb_materials";
const quantityColumnName = "Qty in Un. of Entry";
const postingDateColumnName = "Posting Date";
const factoryCodeExpression = "NULLIF(TRIM(RIGHT(`Name 1`, 2)), '')";
// const factoryNameExpression = "MIN(NULLIF(TRIM(`District Name`), ''))";
// const factoryNameExpression = "MIN(NULLIF(TRIM(SUBSTRING_INDEX(SUBSTRING_INDEX(`Name 1`, ' – ', 1), 'TBH ', -1)), ''))";
const factoryNameExpression =
  "SUBSTRING_INDEX(SUBSTRING_INDEX(`Name 1`, ' ', 2), ' ', -1)";
// const plantNameExpression = "MIN(NULLIF(TRIM(`Plant`), ''))";
const vendorKeyExpression = "NULLIF(TRIM(`Vendor`), '')";
const vendorNameExpression = "MIN(NULLIF(TRIM(`Vendor Name`), ''))";

type MaterialSummaryRow = RowDataPacket & {
  totalVolumeTon: number | string | null;
  vendorCount: number | string | null;
  provinceCount: number | string | null;
  factoryCount: number | string | null;
};

type PurchaseVolumeByFactoryRow = RowDataPacket & {
  factoryCode: string | null;
  factoryName: string | null;
  totalVolumeTon: number | string | null;
};

type MonthlyPurchaseVolumeRow = RowDataPacket & {
  factoryCode: string | null;
  factoryName: string | null;
  month: string | null;
  totalVolumeTon: number | string | null;
};

type TopVendorRow = RowDataPacket & {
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

type ProvinceSourceVolumeRow = RowDataPacket & {
  factoryCode: string | null;
  factoryName: string | null;
  provinceName: string | null;
  totalVolumeTon: number | string | null;
};

type MaterialQualityRiskRow = RowDataPacket & {
  provinceName: string | null;
  districtName?: string | null;
  totalVolumeTon: number | string | null;
  sampleCount: number | string | null;
  drc: number | string | null;
  dirt: number | string | null;
  n2: number | string | null;
  p0: number | string | null;
  p30: number | string | null;
  pri: number | string | null;
  mv: number | string | null;
  ash: number | string | null;
};

type MaterialDrcSummaryRow = RowDataPacket & {
  factoryCode?: string | null;
  factoryName?: string | null;
  name: string | null;
  totalVolumeTon: number | string | null;
  averageDrc: number | string | null;
};

export class MaterialSummaryService {
  async getSummaryStats() {
    const [rows] = await dbPool.query<MaterialSummaryRow[]>(`
      SELECT
        COALESCE(SUM(\`${quantityColumnName}\`), 0) / 1000 AS totalVolumeTon,
        COUNT(DISTINCT NULLIF(TRIM(\`Vendor\`), '')) AS vendorCount,
        COUNT(DISTINCT NULLIF(TRIM(\`Province Name\`), '')) AS provinceCount,
        COUNT(DISTINCT ${factoryCodeExpression}) AS factoryCount
      FROM \`${materialTableName}\`
    `);

    const summary = rows[0];

    return [
      new DashboardStatModel({
        id: "total-volume",
        value: decimalFormatter.format(toNumber(summary?.totalVolumeTon)),
        unit: "ตัน",
        label: "ปริมาณตัน",
        description: "ปริมาณรับซื้อรวม",
        tone: "accent",
      }),
      new DashboardStatModel({
        id: "vendor-count",
        value: integerFormatter.format(toNumber(summary?.vendorCount)),
        unit: "ราย",
        label: "ผู้ขาย",
        description: "ผู้ขาย (Vendors)",
        tone: "success",
      }),
      new DashboardStatModel({
        id: "province-count",
        value: integerFormatter.format(toNumber(summary?.provinceCount)),
        unit: "จังหวัด",
        label: "จังหวัด",
        description: "แหล่งที่มาวัตถุดิบ",
        tone: "warning",
      }),
      new DashboardStatModel({
        id: "factory-count",
        value: integerFormatter.format(toNumber(summary?.factoryCount)),
        unit: "โรงงาน",
        label: "โรงงาน",
        description: "พื้นที่ดำเนินงาน",
        tone: "danger",
      }),
    ];
  }

  async getPurchaseVolumeByFactory(): Promise<PurchaseVolumeByFactoryModel[]> {
    const [rows] = await dbPool.query<PurchaseVolumeByFactoryRow[]>(`
      SELECT
        ${factoryCodeExpression} AS factoryCode,
        ${factoryNameExpression} AS factoryName,
        COALESCE(SUM(\`${quantityColumnName}\`), 0) / 1000 AS totalVolumeTon
      FROM \`${materialTableName}\`
      GROUP BY ${factoryCodeExpression}
      HAVING factoryCode IS NOT NULL
      ORDER BY totalVolumeTon DESC
    `);

    return rows.map((row) => this.mapFactoryVolumeRow(row));
  }

  async getMonthlyPurchaseVolume(): Promise<MonthlyPurchaseVolumeModel[]> {
    const monthExpression = `DATE_FORMAT(\`${postingDateColumnName}\`, '%Y-%m')`;
    const [rows] = await dbPool.query<MonthlyPurchaseVolumeRow[]>(`
      SELECT
        ${monthExpression} AS month,
        ${factoryCodeExpression} AS factoryCode,
        ${factoryNameExpression} AS factoryName,
        COALESCE(SUM(\`${quantityColumnName}\`), 0) / 1000 AS totalVolumeTon
      FROM \`${materialTableName}\`
      WHERE \`${postingDateColumnName}\` IS NOT NULL
      GROUP BY ${monthExpression}, ${factoryCodeExpression}
      HAVING month IS NOT NULL AND factoryCode IS NOT NULL
      ORDER BY month ASC, factoryCode ASC
    `);

    return rows.map((row) => ({
      ...this.mapFactoryVolumeRow(row),
      month: row.month ?? "",
    }));
  }

  async getTopVendors(limit = 10): Promise<TopVendorModel[]> {
    const [rows] = await dbPool.query<TopVendorRow[]>(
      `
        SELECT
          COALESCE(${vendorNameExpression}, ${vendorKeyExpression}) AS vendor,
          COALESCE(SUM(\`${quantityColumnName}\`), 0) / 1000 AS totalVolumeTon
        FROM \`${materialTableName}\`
        GROUP BY ${vendorKeyExpression}
        HAVING vendor IS NOT NULL
        ORDER BY totalVolumeTon DESC
        LIMIT ?
      `,
      [limit],
    );

    return rows.map((row, index) => ({
      rank: index + 1,
      vendor: row.vendor ?? "-",
      totalVolumeTon: toNumber(row.totalVolumeTon),
    }));
  }

  async getVendorDependencyRisk(): Promise<VendorDependencyRiskModel[]> {
    const [rows] = await dbPool.query<VendorDependencyRiskRow[]>(`
      WITH vendor_volume AS (
        SELECT
          ${factoryCodeExpression} AS factoryCode,
          ${factoryNameExpression} AS factoryName,
          ${vendorKeyExpression} AS vendorKey,
          ${vendorNameExpression} AS vendorName,
          COALESCE(SUM(\`${quantityColumnName}\`), 0) / 1000 AS totalVolumeTon
        FROM \`${materialTableName}\`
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
        SUM(CASE WHEN vendorRank <= 1 THEN totalVolumeTon ELSE 0 END) /
          NULLIF(MAX(factoryTotalVolumeTon), 0) * 100 AS topTwoShare
      FROM ranked_vendor
      GROUP BY factoryCode
      ORDER BY factoryCode ASC
    `);
    // const [rows] = await dbPool.query<VendorDependencyRiskRow[]>(`
    //   WITH vendor_volume AS (
    //     SELECT
    //       ${factoryCodeExpression} AS factoryCode,
    //       ${plantNameExpression} AS factoryName,
    //       ${vendorKeyExpression} AS vendorKey,
    //       ${vendorNameExpression} AS vendorName,
    //       COALESCE(SUM(\`${quantityColumnName}\`), 0) / 1000 AS totalVolumeTon
    //     FROM \`${materialTableName}\`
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
        riskLevel: this.getRiskLevel(topTwoShare),
      };
    });
  }

  async getProvinceSourceVolumes(): Promise<ProvinceSourceVolumeModel[]> {
    const [rows] = await dbPool.query<ProvinceSourceVolumeRow[]>(`
      SELECT
        ${factoryCodeExpression} AS factoryCode,
        ${factoryNameExpression} AS factoryName,
        NULLIF(TRIM(\`Province Name\`), '') AS provinceName,
        COALESCE(SUM(\`${quantityColumnName}\`), 0) / 1000 AS totalVolumeTon
      FROM \`${materialTableName}\`
      GROUP BY ${factoryCodeExpression}, NULLIF(TRIM(\`Province Name\`), '')
      HAVING factoryCode IS NOT NULL AND provinceName IS NOT NULL
      ORDER BY factoryCode ASC, totalVolumeTon DESC
    `);

    return rows.map((row) => {
      const factoryCode = row.factoryCode ?? "N/A";

      return {
        factoryCode,
        factoryLabel: this.formatFactoryLabel(factoryCode, row.factoryName),
        provinceName: row.provinceName ?? "-",
        totalVolumeTon: toNumber(row.totalVolumeTon),
      };
    });
  }

  async getMaterialQualityRisk(limit = 10): Promise<{
    province: MaterialQualityRiskModel[];
    district: MaterialQualityRiskModel[];
  }> {
    const provinceRows = await this.getMaterialQualityRows("province", limit);
    const districtRows = await this.getMaterialQualityRows("district", limit);

    return {
      province: provinceRows.map((row) =>
        this.mapMaterialQualityRow(row, "province"),
      ),
      district: districtRows.map((row) =>
        this.mapMaterialQualityRow(row, "district"),
      ),
    };
  }

  async getMaterialDrcByVendor(limit = 15): Promise<MaterialDrcSummaryModel[]> {
    const [rows] = await dbPool.query<MaterialDrcSummaryRow[]>(
      `
        SELECT
          COALESCE(${vendorNameExpression}, ${vendorKeyExpression}) AS name,
          COALESCE(SUM(\`${quantityColumnName}\`), 0) / 1000 AS totalVolumeTon,
          SUM(\`DRC\` * \`${quantityColumnName}\`) /
            NULLIF(SUM(\`${quantityColumnName}\`), 0) AS averageDrc
        FROM \`${materialTableName}\`
        WHERE \`DRC\` BETWEEN 1 AND 100
          AND \`${quantityColumnName}\` > 0
        GROUP BY ${vendorKeyExpression}
        HAVING name IS NOT NULL
        ORDER BY totalVolumeTon DESC
        LIMIT ?
      `,
      [limit],
    );

    return rows.map((row) => this.mapMaterialDrcSummaryRow(row));
  }

  async getMaterialDrcByFactory(): Promise<MaterialDrcSummaryModel[]> {
    const [rows] = await dbPool.query<MaterialDrcSummaryRow[]>(`
      SELECT
        ${factoryCodeExpression} AS factoryCode,
        ${factoryNameExpression} AS factoryName,
        COALESCE(SUM(\`${quantityColumnName}\`), 0) / 1000 AS totalVolumeTon,
        SUM(\`DRC\` * \`${quantityColumnName}\`) /
          NULLIF(SUM(\`${quantityColumnName}\`), 0) AS averageDrc
      FROM \`${materialTableName}\`
      WHERE \`DRC\` BETWEEN 1 AND 100
        AND \`${quantityColumnName}\` > 0
      GROUP BY ${factoryCodeExpression}
      HAVING factoryCode IS NOT NULL
      ORDER BY factoryCode ASC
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

  private mapFactoryVolumeRow(
    row: PurchaseVolumeByFactoryRow | MonthlyPurchaseVolumeRow,
  ) {
    const factoryCode = row.factoryCode ?? "N/A";
    const factoryName = row.factoryName?.trim();

    return {
      factoryCode,
      factoryLabel: this.formatFactoryLabel(factoryCode, factoryName),
      totalVolumeTon: toNumber(row.totalVolumeTon),
    };
  }

  private formatFactoryLabel(factoryCode: string, factoryName?: string | null) {
    const normalizedFactoryName = factoryName?.trim();

    return normalizedFactoryName
      ? `${normalizedFactoryName} (${factoryCode})`
      : factoryCode;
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

  private async getMaterialQualityRows(
    areaType: "province" | "district",
    limit: number,
  ) {
    const provinceExpression = "NULLIF(TRIM(`Province Name`), '')";
    const districtExpression = "NULLIF(TRIM(`District Name`), '')";
    const groupFields =
      areaType === "province"
        ? `${provinceExpression}`
        : `${provinceExpression}, ${districtExpression}`;
    const districtSelect =
      areaType === "province"
        ? "NULL AS districtName"
        : `${districtExpression} AS districtName`;

    const [rows] = await dbPool.query<MaterialQualityRiskRow[]>(
      `
        SELECT
          ${provinceExpression} AS provinceName,
          ${districtSelect},
          COALESCE(SUM(\`${quantityColumnName}\`), 0) / 1000 AS totalVolumeTon,
          COUNT(*) AS sampleCount,
          AVG(\`DRC\`) AS drc,
          AVG(\`Dirt\`) AS dirt,
          AVG(\`N2\`) AS n2,
          AVG(\`P0\`) AS p0,
          AVG(\`P30\`) AS p30,
          AVG(\`PRI\`) AS pri,
          AVG(\`MV\`) AS mv,
          AVG(\`Ash\`) AS ash
        FROM \`${materialTableName}\`
        GROUP BY ${groupFields}
        HAVING provinceName IS NOT NULL
          ${areaType === "district" ? "AND districtName IS NOT NULL" : ""}
        ORDER BY totalVolumeTon DESC
        LIMIT ?
      `,
      [limit],
    );

    return rows;
  }

  private mapMaterialQualityRow(
    row: MaterialQualityRiskRow,
    areaType: "province" | "district",
  ): MaterialQualityRiskModel {
    return {
      areaType,
      provinceName: row.provinceName ?? "-",
      districtName: row.districtName ?? undefined,
      totalVolumeTon: toNumber(row.totalVolumeTon),
      sampleCount: toNumber(row.sampleCount),
      drc: toNumber(row.drc),
      dirt: toNumber(row.dirt),
      n2: toNumber(row.n2),
      p0: toNumber(row.p0),
      p30: toNumber(row.p30),
      pri: toNumber(row.pri),
      mv: toNumber(row.mv),
      ash: toNumber(row.ash),
    };
  }

  private mapMaterialDrcSummaryRow(
    row: MaterialDrcSummaryRow,
  ): MaterialDrcSummaryModel {
    return {
      name: row.name ?? "-",
      totalVolumeTon: toNumber(row.totalVolumeTon),
      averageDrc: toNumber(row.averageDrc),
    };
  }
}
