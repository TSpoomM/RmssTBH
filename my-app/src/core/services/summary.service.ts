import type { RowDataPacket } from "mysql2";
import { DashboardStatModel } from "@/src/core/models/dashboard/dashboardStat.model";
import type {
  MaterialDrcSummaryModel,
  MaterialQualityOverviewModel,
  MaterialQualityRiskModel,
  MaterialTestingFactoryOverviewModel,
  MaterialTestingVendorOverviewModel,
} from "@/src/core/models/dashboard/qualityRisk.model";
import type { MonthlyPurchaseVolumeModel } from "@/src/core/models/dashboard/monthlyVolume.model";
import type { ProvinceSourceVolumeModel } from "@/src/core/models/dashboard/provinceVolume.model";
import type { PurchaseVolumeByFactoryModel } from "@/src/core/models/dashboard/factoryVolume.model";
import type { TopVendorModel } from "@/src/core/models/dashboard/topVendor.model";
import type { TopVendorByFactoryModel } from "@/src/core/models/dashboard/topVendorByFactory.model";
import type { VendorMaterialVolumeModel } from "@/src/core/models/dashboard/vendorMaterialVolume.model";
import type { VendorMaterialVolumeByFactoryModel } from "@/src/core/models/dashboard/vendorMaterialVolumeByFactory.model";
import type { ProvinceMaterialVolumeModel } from "@/src/core/models/dashboard/provinceMaterialVolume.model";
import type {
  VendorDependencyRiskLevel,
  VendorDependencyRiskModel,
} from "@/src/core/models/dashboard/vendorRisk.model";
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
const testedDocumentExpression = `
  CASE
    WHEN NULLIF(\`N2\`, 0) IS NOT NULL
      OR NULLIF(\`P0\`, 0) IS NOT NULL
      OR NULLIF(\`P30\`, 0) IS NOT NULL
      OR NULLIF(\`PRI\`, 0) IS NOT NULL
      OR NULLIF(\`MV\`, 0) IS NOT NULL
      OR NULLIF(\`Dirt\`, 0) IS NOT NULL
      OR NULLIF(\`Ash\`, 0) IS NOT NULL
    THEN NULLIF(TRIM(\`Material Document\`), '')
  END
`;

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

type TopVendorByFactoryRow = RowDataPacket & {
  factoryCode: string | null;
  factoryName: string | null;
  vendor: string | null;
  totalVolumeTon: number | string | null;
  vendorRank: number | string | null;
};

type VendorMaterialVolumeRow = RowDataPacket & {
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

type ProvinceMaterialVolumeRow = RowDataPacket & {
  factoryCode: string | null;
  provinceName: string | null;
  materialDescription: string | null;
  totalVolumeTon: number | string | null;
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
  vendorName?: string | null;
  documentCount: number | string | null;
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
  materialDescription: string | null;
  name: string | null;
  totalVolumeTon: number | string | null;
  averageDrc: number | string | null;
};

type MaterialQualityOverviewRow = RowDataPacket & {
  testName: string;
  coveragePercent: number | string | null;
  inspectedCount: number | string | null;
  averageValue: number | string | null;
};

type MaterialTestingFactoryOverviewRow = RowDataPacket & {
  factoryCode: string | null;
  factoryName: string | null;
  testedDocumentCount: number | string | null;
  totalCount: number | string | null;
  drcInspectedCount: number | string | null;
  drcAverageValue: number | string | null;
  dirtInspectedCount: number | string | null;
  dirtAverageValue: number | string | null;
  n2InspectedCount: number | string | null;
  n2AverageValue: number | string | null;
  p0InspectedCount: number | string | null;
  p0AverageValue: number | string | null;
  p30InspectedCount: number | string | null;
  p30AverageValue: number | string | null;
  priInspectedCount: number | string | null;
  priAverageValue: number | string | null;
  mvInspectedCount: number | string | null;
  mvAverageValue: number | string | null;
  ashInspectedCount: number | string | null;
  ashAverageValue: number | string | null;
};

type MaterialTestingVendorOverviewRow = MaterialTestingFactoryOverviewRow & {
  vendorKey: string | null;
  vendorName: string | null;
  totalVolumeTon: number | string | null;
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

  async getTopVendorsByFactory(
    limit = 3,
  ): Promise<TopVendorByFactoryModel[]> {
    const [rows] = await dbPool.query<TopVendorByFactoryRow[]>(
      `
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
    const [rows] = await dbPool.query<VendorMaterialVolumeRow[]>(`
      SELECT
        COALESCE(${vendorNameExpression}, ${vendorKeyExpression}) AS vendor,
        COALESCE(NULLIF(TRIM(\`Material Description\`), ''), 'N/A') AS materialDescription,
        COALESCE(SUM(\`${quantityColumnName}\`), 0) / 1000 AS totalVolumeTon
      FROM \`${materialTableName}\`
      GROUP BY ${vendorKeyExpression}, COALESCE(NULLIF(TRIM(\`Material Description\`), ''), 'N/A')
      HAVING vendor IS NOT NULL
      ORDER BY vendor ASC, totalVolumeTon DESC
    `);

    return rows.map((row) => ({
      vendor: row.vendor ?? "-",
      materialDescription: row.materialDescription ?? "N/A",
      totalVolumeTon: toNumber(row.totalVolumeTon),
    }));
  }

  async getMaterialVolumeByVendorAndFactory(): Promise<
    VendorMaterialVolumeByFactoryModel[]
  > {
    const [rows] = await dbPool.query<VendorMaterialVolumeByFactoryRow[]>(`
      SELECT
        ${factoryCodeExpression} AS factoryCode,
        COALESCE(${vendorNameExpression}, ${vendorKeyExpression}) AS vendor,
        COALESCE(NULLIF(TRIM(\`Material Description\`), ''), 'N/A') AS materialDescription,
        COALESCE(SUM(\`${quantityColumnName}\`), 0) / 1000 AS totalVolumeTon
      FROM \`${materialTableName}\`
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

  async getMaterialVolumeByProvinceAndFactory(): Promise<
    ProvinceMaterialVolumeModel[]
  > {
    const [rows] = await dbPool.query<ProvinceMaterialVolumeRow[]>(`
      SELECT
        ${factoryCodeExpression} AS factoryCode,
        NULLIF(TRIM(\`Province Name\`), '') AS provinceName,
        COALESCE(NULLIF(TRIM(\`Material Description\`), ''), 'N/A') AS materialDescription,
        COALESCE(SUM(\`${quantityColumnName}\`), 0) / 1000 AS totalVolumeTon
      FROM \`${materialTableName}\`
      GROUP BY
        ${factoryCodeExpression},
        NULLIF(TRIM(\`Province Name\`), ''),
        COALESCE(NULLIF(TRIM(\`Material Description\`), ''), 'N/A')
      HAVING factoryCode IS NOT NULL AND provinceName IS NOT NULL
      ORDER BY factoryCode ASC, provinceName ASC, totalVolumeTon DESC
    `);

    return rows.map((row) => ({
      factoryCode: row.factoryCode ?? "N/A",
      provinceName: row.provinceName ?? "-",
      materialDescription: row.materialDescription ?? "N/A",
      totalVolumeTon: toNumber(row.totalVolumeTon),
    }));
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
    vendor: MaterialQualityRiskModel[];
  }> {
    const provinceRows = await this.getMaterialQualityRows("province", limit);
    const districtRows = await this.getMaterialQualityRows("district", limit);
    const vendorRows = await this.getMaterialQualityRows("vendor", 15);

    return {
      province: provinceRows.map((row) =>
        this.mapMaterialQualityRow(row, "province"),
      ),
      district: districtRows.map((row) =>
        this.mapMaterialQualityRow(row, "district"),
      ),
      vendor: vendorRows.map((row) =>
        this.mapMaterialQualityRow(row, "vendor"),
      ),
    };
  }

  async getMaterialDrcByVendor(limit = 10): Promise<MaterialDrcSummaryModel[]> {
    const [rows] = await dbPool.query<MaterialDrcSummaryRow[]>(
      `
        WITH vendor_totals AS (
          SELECT
            ${vendorKeyExpression} AS vendorKey,
            COALESCE(SUM(\`${quantityColumnName}\`), 0) / 1000 AS totalVolumeTon
          FROM \`${materialTableName}\`
          WHERE \`DRC\` BETWEEN 1 AND 100
            AND \`${quantityColumnName}\` > 0
          GROUP BY ${vendorKeyExpression}
          HAVING vendorKey IS NOT NULL
          ORDER BY totalVolumeTon DESC
          LIMIT ?
        )
        SELECT
          COALESCE(${vendorNameExpression}, ${vendorKeyExpression}) AS name,
          COALESCE(NULLIF(TRIM(\`Material Description\`), ''), 'N/A') AS materialDescription,
          COALESCE(SUM(\`${quantityColumnName}\`), 0) / 1000 AS totalVolumeTon,
          SUM(\`DRC\` * \`${quantityColumnName}\`) /
            NULLIF(SUM(\`${quantityColumnName}\`), 0) AS averageDrc
        FROM \`${materialTableName}\`
        INNER JOIN vendor_totals
          ON vendor_totals.vendorKey = ${vendorKeyExpression}
        WHERE \`DRC\` BETWEEN 1 AND 100
          AND \`${quantityColumnName}\` > 0
        GROUP BY ${vendorKeyExpression}, COALESCE(NULLIF(TRIM(\`Material Description\`), ''), 'N/A')
        ORDER BY MAX(vendor_totals.totalVolumeTon) DESC, name ASC, totalVolumeTon DESC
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
        COALESCE(NULLIF(TRIM(\`Material Description\`), ''), 'N/A') AS materialDescription,
        COALESCE(SUM(\`${quantityColumnName}\`), 0) / 1000 AS totalVolumeTon,
        SUM(\`DRC\` * \`${quantityColumnName}\`) /
          NULLIF(SUM(\`${quantityColumnName}\`), 0) AS averageDrc
      FROM \`${materialTableName}\`
      WHERE \`DRC\` BETWEEN 1 AND 100
        AND \`${quantityColumnName}\` > 0
      GROUP BY ${factoryCodeExpression}, COALESCE(NULLIF(TRIM(\`Material Description\`), ''), 'N/A')
      HAVING factoryCode IS NOT NULL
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

  async getMaterialQualityOverview(): Promise<MaterialQualityOverviewModel[]> {
    const [rows] = await dbPool.query<MaterialQualityOverviewRow[]>(`
      WITH document_quality AS (
        SELECT
          NULLIF(TRIM(\`Material Document\`), '') AS materialDocument,
          AVG(CASE WHEN \`DRC\` BETWEEN 1 AND 100 THEN \`DRC\` END) AS drc,
          AVG(NULLIF(\`Dirt\`, 0)) AS dirt,
          AVG(NULLIF(\`N2\`, 0)) AS n2,
          AVG(NULLIF(\`P0\`, 0)) AS p0,
          AVG(NULLIF(\`P30\`, 0)) AS p30,
          AVG(NULLIF(\`PRI\`, 0)) AS pri,
          AVG(NULLIF(\`MV\`, 0)) AS mv,
          AVG(NULLIF(\`Ash\`, 0)) AS ash
        FROM \`${materialTableName}\`
        GROUP BY NULLIF(TRIM(\`Material Document\`), '')
        HAVING materialDocument IS NOT NULL
      ),
      total_documents AS (
        SELECT COUNT(*) AS totalCount
        FROM document_quality
      )
      SELECT
        'DRC' AS testName,
        COUNT(drc) / NULLIF(MAX(total_documents.totalCount), 0) * 100 AS coveragePercent,
        COUNT(drc) AS inspectedCount,
        AVG(drc) AS averageValue
      FROM document_quality
      CROSS JOIN total_documents
      UNION ALL
      SELECT
        'Dirt',
        COUNT(dirt) / NULLIF(MAX(total_documents.totalCount), 0) * 100,
        COUNT(dirt),
        AVG(dirt)
      FROM document_quality
      CROSS JOIN total_documents
      UNION ALL
      SELECT
        'N2',
        COUNT(n2) / NULLIF(MAX(total_documents.totalCount), 0) * 100,
        COUNT(n2),
        AVG(n2)
      FROM document_quality
      CROSS JOIN total_documents
      UNION ALL
      SELECT
        'P0',
        COUNT(p0) / NULLIF(MAX(total_documents.totalCount), 0) * 100,
        COUNT(p0),
        AVG(p0)
      FROM document_quality
      CROSS JOIN total_documents
      UNION ALL
      SELECT
        'P30',
        COUNT(p30) / NULLIF(MAX(total_documents.totalCount), 0) * 100,
        COUNT(p30),
        AVG(p30)
      FROM document_quality
      CROSS JOIN total_documents
      UNION ALL
      SELECT
        'PRI',
        COUNT(pri) / NULLIF(MAX(total_documents.totalCount), 0) * 100,
        COUNT(pri),
        AVG(pri)
      FROM document_quality
      CROSS JOIN total_documents
      UNION ALL
      SELECT
        'MV',
        COUNT(mv) / NULLIF(MAX(total_documents.totalCount), 0) * 100,
        COUNT(mv),
        AVG(mv)
      FROM document_quality
      CROSS JOIN total_documents
      UNION ALL
      SELECT
        'Ash',
        COUNT(ash) / NULLIF(MAX(total_documents.totalCount), 0) * 100,
        COUNT(ash),
        AVG(ash)
      FROM document_quality
      CROSS JOIN total_documents
    `);

    return rows.map((row) => ({
      testName: row.testName,
      coveragePercent: toNumber(row.coveragePercent),
      inspectedCount: toNumber(row.inspectedCount),
      averageValue: toNumber(row.averageValue),
    }));
  }

  async getMaterialTestingOverviewByFactory(): Promise<
    MaterialTestingFactoryOverviewModel[]
  > {
    const [rows] = await dbPool.query<MaterialTestingFactoryOverviewRow[]>(`
      WITH document_quality AS (
        SELECT
          ${factoryCodeExpression} AS factoryCode,
          ${factoryNameExpression} AS factoryName,
          NULLIF(TRIM(\`Material Document\`), '') AS materialDocument,
          AVG(CASE WHEN \`DRC\` BETWEEN 1 AND 100 THEN \`DRC\` END) AS drc,
          AVG(NULLIF(\`Dirt\`, 0)) AS dirt,
          AVG(NULLIF(\`N2\`, 0)) AS n2,
          AVG(NULLIF(\`P0\`, 0)) AS p0,
          AVG(NULLIF(\`P30\`, 0)) AS p30,
          AVG(NULLIF(\`PRI\`, 0)) AS pri,
          AVG(NULLIF(\`MV\`, 0)) AS mv,
          AVG(NULLIF(\`Ash\`, 0)) AS ash
        FROM \`${materialTableName}\`
        GROUP BY ${factoryCodeExpression}, NULLIF(TRIM(\`Material Document\`), '')
        HAVING factoryCode IS NOT NULL AND materialDocument IS NOT NULL
      )
      SELECT
        factoryCode,
        MIN(factoryName) AS factoryName,
        SUM(CASE WHEN n2 IS NOT NULL OR p0 IS NOT NULL OR p30 IS NOT NULL OR pri IS NOT NULL OR mv IS NOT NULL OR dirt IS NOT NULL OR ash IS NOT NULL THEN 1 ELSE 0 END) AS testedDocumentCount,
        COUNT(*) AS totalCount,
        COUNT(drc) AS drcInspectedCount,
        AVG(drc) AS drcAverageValue,
        COUNT(dirt) AS dirtInspectedCount,
        AVG(dirt) AS dirtAverageValue,
        COUNT(n2) AS n2InspectedCount,
        AVG(n2) AS n2AverageValue,
        COUNT(p0) AS p0InspectedCount,
        AVG(p0) AS p0AverageValue,
        COUNT(p30) AS p30InspectedCount,
        AVG(p30) AS p30AverageValue,
        COUNT(pri) AS priInspectedCount,
        AVG(pri) AS priAverageValue,
        COUNT(mv) AS mvInspectedCount,
        AVG(mv) AS mvAverageValue,
        COUNT(ash) AS ashInspectedCount,
        AVG(ash) AS ashAverageValue
      FROM document_quality
      GROUP BY factoryCode
      ORDER BY factoryCode ASC
    `);

    return rows.map((row) => this.mapMaterialTestingFactoryOverviewRow(row));
  }

  async getMaterialTestingOverviewByVendor(
    limit = 15,
  ): Promise<MaterialTestingVendorOverviewModel[]> {
    const [rows] = await dbPool.query<MaterialTestingVendorOverviewRow[]>(
      `
        WITH document_quality AS (
          SELECT
            ${vendorKeyExpression} AS vendorKey,
            COALESCE(${vendorNameExpression}, ${vendorKeyExpression}) AS vendorName,
            NULLIF(TRIM(\`Material Document\`), '') AS materialDocument,
            COALESCE(SUM(\`${quantityColumnName}\`), 0) / 1000 AS totalVolumeTon,
            AVG(CASE WHEN \`DRC\` BETWEEN 1 AND 100 THEN \`DRC\` END) AS drc,
            AVG(NULLIF(\`Dirt\`, 0)) AS dirt,
            AVG(NULLIF(\`N2\`, 0)) AS n2,
            AVG(NULLIF(\`P0\`, 0)) AS p0,
            AVG(NULLIF(\`P30\`, 0)) AS p30,
            AVG(NULLIF(\`PRI\`, 0)) AS pri,
            AVG(NULLIF(\`MV\`, 0)) AS mv,
            AVG(NULLIF(\`Ash\`, 0)) AS ash
          FROM \`${materialTableName}\`
          GROUP BY ${vendorKeyExpression}, NULLIF(TRIM(\`Material Document\`), '')
          HAVING vendorKey IS NOT NULL AND materialDocument IS NOT NULL
        )
        SELECT
          vendorKey,
          MIN(vendorName) AS vendorName,
          COALESCE(SUM(totalVolumeTon), 0) AS totalVolumeTon,
          SUM(CASE WHEN n2 IS NOT NULL OR p0 IS NOT NULL OR p30 IS NOT NULL OR pri IS NOT NULL OR mv IS NOT NULL OR dirt IS NOT NULL OR ash IS NOT NULL THEN 1 ELSE 0 END) AS testedDocumentCount,
          COUNT(*) AS totalCount,
          COUNT(drc) AS drcInspectedCount,
          AVG(drc) AS drcAverageValue,
          COUNT(dirt) AS dirtInspectedCount,
          AVG(dirt) AS dirtAverageValue,
          COUNT(n2) AS n2InspectedCount,
          AVG(n2) AS n2AverageValue,
          COUNT(p0) AS p0InspectedCount,
          AVG(p0) AS p0AverageValue,
          COUNT(p30) AS p30InspectedCount,
          AVG(p30) AS p30AverageValue,
          COUNT(pri) AS priInspectedCount,
          AVG(pri) AS priAverageValue,
          COUNT(mv) AS mvInspectedCount,
          AVG(mv) AS mvAverageValue,
          COUNT(ash) AS ashInspectedCount,
          AVG(ash) AS ashAverageValue
        FROM document_quality
        GROUP BY vendorKey
        ORDER BY totalVolumeTon DESC, vendorName ASC
        LIMIT ?
      `,
      [limit],
    );

    return rows.map((row) => this.mapMaterialTestingVendorOverviewRow(row));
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
    areaType: "province" | "district" | "vendor",
    limit?: number,
  ) {
    const provinceExpression = "NULLIF(TRIM(`Province Name`), '')";
    const districtExpression = "NULLIF(TRIM(`District Name`), '')";
    const areaConfig = {
      district: {
        districtSelect: `${districtExpression} AS districtName`,
        groupFields: `${provinceExpression}, ${districtExpression}`,
        having: "provinceName IS NOT NULL AND districtName IS NOT NULL",
        orderBy: "totalVolumeTon DESC",
        outerGroupFields: "provinceName, districtName",
        provinceSelect: `${provinceExpression} AS provinceName`,
        vendorSelect: "NULL AS vendorName",
      },
      province: {
        districtSelect: "NULL AS districtName",
        groupFields: `${provinceExpression}`,
        having: "provinceName IS NOT NULL",
        orderBy: "totalVolumeTon DESC",
        outerGroupFields: "provinceName",
        provinceSelect: `${provinceExpression} AS provinceName`,
        vendorSelect: "NULL AS vendorName",
      },
      vendor: {
        districtSelect: "NULL AS districtName",
        groupFields: `${vendorKeyExpression}`,
        having: "vendorName IS NOT NULL",
        orderBy: "totalVolumeTon DESC, vendorName ASC",
        outerGroupFields: "vendorName",
        provinceSelect: "NULL AS provinceName",
        vendorSelect: `COALESCE(${vendorNameExpression}, ${vendorKeyExpression}) AS vendorName`,
      },
    }[areaType];

    const [rows] = await dbPool.query<MaterialQualityRiskRow[]>(
      `
        WITH document_quality AS (
          SELECT
            ${areaConfig.provinceSelect},
            ${areaConfig.districtSelect},
            ${areaConfig.vendorSelect},
            NULLIF(TRIM(\`Material Document\`), '') AS materialDocument,
            COALESCE(SUM(\`${quantityColumnName}\`), 0) / 1000 AS totalVolumeTon,
            COUNT(*) AS sampleCount,
            AVG(CASE WHEN \`DRC\` BETWEEN 1 AND 100 THEN \`DRC\` END) AS drc,
            AVG(NULLIF(\`Dirt\`, 0)) AS dirt,
            AVG(NULLIF(\`N2\`, 0)) AS n2,
            AVG(NULLIF(\`P0\`, 0)) AS p0,
            AVG(NULLIF(\`P30\`, 0)) AS p30,
            AVG(NULLIF(\`PRI\`, 0)) AS pri,
            AVG(NULLIF(\`MV\`, 0)) AS mv,
            AVG(NULLIF(\`Ash\`, 0)) AS ash
          FROM \`${materialTableName}\`
          GROUP BY ${areaConfig.groupFields}, NULLIF(TRIM(\`Material Document\`), '')
          HAVING ${areaConfig.having} AND materialDocument IS NOT NULL
        )
        SELECT
          MIN(provinceName) AS provinceName,
          MIN(districtName) AS districtName,
          MIN(vendorName) AS vendorName,
          COUNT(*) AS documentCount,
          COALESCE(SUM(totalVolumeTon), 0) AS totalVolumeTon,
          SUM(sampleCount) AS sampleCount,
          AVG(drc) AS drc,
          AVG(dirt) AS dirt,
          AVG(n2) AS n2,
          AVG(p0) AS p0,
          AVG(p30) AS p30,
          AVG(pri) AS pri,
          AVG(mv) AS mv,
          AVG(ash) AS ash
        FROM document_quality
        GROUP BY ${areaConfig.outerGroupFields}
        ORDER BY ${areaConfig.orderBy}
        ${limit ? "LIMIT ?" : ""}
      `,
      limit ? [limit] : [],
    );

    return rows;
  }

  private mapMaterialQualityRow(
    row: MaterialQualityRiskRow,
    areaType: "province" | "district" | "vendor",
  ): MaterialQualityRiskModel {
    return {
      areaType,
      provinceName: row.provinceName ?? "-",
      districtName: row.districtName ?? undefined,
      vendorName: row.vendorName ?? undefined,
      documentCount: toNumber(row.documentCount),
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
      materialDescription: row.materialDescription ?? "N/A",
      name: row.name ?? "-",
      totalVolumeTon: toNumber(row.totalVolumeTon),
      averageDrc: toNumber(row.averageDrc),
    };
  }

  private mapMaterialTestingFactoryOverviewRow(
    row: MaterialTestingFactoryOverviewRow,
  ): MaterialTestingFactoryOverviewModel {
    const totalCount = toNumber(row.totalCount);
    const toTest = (
      testName: string,
      inspectedCount: number | string | null,
      averageValue: number | string | null,
    ) => {
      const normalizedInspectedCount = toNumber(inspectedCount);

      return {
        testName,
        coveragePercent:
          totalCount > 0 ? (normalizedInspectedCount / totalCount) * 100 : 0,
        inspectedCount: normalizedInspectedCount,
        averageValue: toNumber(averageValue),
      };
    };
    const factoryCode = row.factoryCode ?? "N/A";

    return {
      factoryCode,
      factoryLabel: this.formatFactoryLabel(factoryCode, row.factoryName),
      testedDocumentCount: toNumber(row.testedDocumentCount),
      totalCount,
      tests: [
        toTest("DRC", row.drcInspectedCount, row.drcAverageValue),
        toTest("Dirt", row.dirtInspectedCount, row.dirtAverageValue),
        toTest("N2", row.n2InspectedCount, row.n2AverageValue),
        toTest("P0", row.p0InspectedCount, row.p0AverageValue),
        toTest("P30", row.p30InspectedCount, row.p30AverageValue),
        toTest("PRI", row.priInspectedCount, row.priAverageValue),
        toTest("MV", row.mvInspectedCount, row.mvAverageValue),
        toTest("Ash", row.ashInspectedCount, row.ashAverageValue),
      ],
    };
  }

  private mapMaterialTestingVendorOverviewRow(
    row: MaterialTestingVendorOverviewRow,
  ): MaterialTestingVendorOverviewModel {
    const totalCount = toNumber(row.totalCount);
    const toTest = (
      testName: string,
      inspectedCount: number | string | null,
      averageValue: number | string | null,
    ) => {
      const normalizedInspectedCount = toNumber(inspectedCount);

      return {
        testName,
        coveragePercent:
          totalCount > 0 ? (normalizedInspectedCount / totalCount) * 100 : 0,
        inspectedCount: normalizedInspectedCount,
        averageValue: toNumber(averageValue),
      };
    };

    return {
      vendorKey: row.vendorKey ?? "N/A",
      vendorName: row.vendorName ?? "-",
      testedDocumentCount: toNumber(row.testedDocumentCount),
      totalVolumeTon: toNumber(row.totalVolumeTon),
      totalCount,
      tests: [
        toTest("DRC", row.drcInspectedCount, row.drcAverageValue),
        toTest("Dirt", row.dirtInspectedCount, row.dirtAverageValue),
        toTest("N2", row.n2InspectedCount, row.n2AverageValue),
        toTest("P0", row.p0InspectedCount, row.p0AverageValue),
        toTest("P30", row.p30InspectedCount, row.p30AverageValue),
        toTest("PRI", row.priInspectedCount, row.priAverageValue),
        toTest("MV", row.mvInspectedCount, row.mvAverageValue),
        toTest("Ash", row.ashInspectedCount, row.ashAverageValue),
      ],
    };
  }
}
