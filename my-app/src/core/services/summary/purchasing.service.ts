import type { RowDataPacket } from "mysql2";
import type { PurchaseSummaryStat } from "@/src/core/models/dashboard/purchasingSummary.model";
import type {
  MonthlyMaterialPurchaseVolumeModel,
  MonthlyPurchaseVolumeModel,
} from "@/src/core/models/dashboard/monthlyVolume.model";
import type { ProvinceSourceVolumeModel } from "@/src/core/models/dashboard/provinceVolume.model";
import type { PurchaseVolumeByFactoryModel } from "@/src/core/models/dashboard/factoryVolume.model";
import type {
  AreaMaterialVolumeModel,
  ProvinceMaterialVolumeModel,
  SourceAreaVolumeModel,
} from "@/src/core/models/dashboard/provinceMaterialVolume.model";
import type { MaterialVolumeModel } from "@/src/core/models/dashboard/dashboardFilter.model";

import {
  sourceToken,
  quantityColumnName,
  documentDateColumnName,
  monthExpression,
  factoryCodeExpression,
  factoryNameExpression,
  materialExpression,
} from "./sql";
import { MaterialQueryService } from "./materialQuery";

import { toNumber } from "@/src/lib/formatters";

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

type MonthlyMaterialPurchaseVolumeRow = RowDataPacket & {
  materialDescription: string | null;
  month: string | null;
  totalVolumeTon: number | string | null;
};

type ProvinceMaterialVolumeRow = RowDataPacket & {
  factoryCode: string | null;
  provinceName: string | null;
  materialDescription: string | null;
  totalVolumeTon: number | string | null;
};

type AreaMaterialVolumeRow = ProvinceMaterialVolumeRow & {
  districtName: string | null;
  subdistrictName: string | null;
};

type ProvinceSourceVolumeRow = RowDataPacket & {
  factoryCode: string | null;
  factoryName: string | null;
  provinceName: string | null;
  totalVolumeTon: number | string | null;
};

type SourceAreaVolumeRow = RowDataPacket & {
  provinceName: string | null;
  districtName: string | null;
  subdistrictName: string | null;
  provinceNameLocal: string | null;
  districtNameLocal: string | null;
  subdistrictNameLocal: string | null;
  materialDescription: string | null;
  totalVolumeTon: number | string | null;
};

type MaterialVolumeRow = RowDataPacket & {
  materialDescription: string | null;
  totalVolumeTon: number | string | null;
};

export class PurchasingSummaryService extends MaterialQueryService {
  async getVolumeByMaterial(): Promise<MaterialVolumeModel[]> {
    const [rows] = await this.query<MaterialVolumeRow[]>(`
      SELECT
        ${materialExpression} AS materialDescription,
        COALESCE(SUM(\`${quantityColumnName}\`), 0) / 1000 AS totalVolumeTon
      FROM ${sourceToken}
      GROUP BY ${materialExpression}
      ORDER BY totalVolumeTon DESC
    `);

    return rows.map((row) => ({
      materialDescription: row.materialDescription ?? "N/A",
      totalVolumeTon: toNumber(row.totalVolumeTon),
    }));
  }

  async getSummaryStats(): Promise<PurchaseSummaryStat[]> {
    const [rows] = await this.query<MaterialSummaryRow[]>(`
      SELECT
        COALESCE(SUM(\`${quantityColumnName}\`), 0) / 1000 AS totalVolumeTon,
        COUNT(DISTINCT NULLIF(TRIM(\`Vendor\`), '')) AS vendorCount,
        COUNT(DISTINCT NULLIF(TRIM(\`Province Name\`), '')) AS provinceCount,
        COUNT(DISTINCT ${factoryCodeExpression}) AS factoryCount
      FROM ${sourceToken}
    `);

    const summary = rows[0];

    return [
      {
        id: "total-volume",
        value: toNumber(summary?.totalVolumeTon),
      },
      {
        id: "vendor-count",
        value: toNumber(summary?.vendorCount),
      },
      {
        id: "province-count",
        value: toNumber(summary?.provinceCount),
      },
      {
        id: "factory-count",
        value: toNumber(summary?.factoryCount),
      },
    ];
  }

  async getPurchaseVolumeByFactory(): Promise<PurchaseVolumeByFactoryModel[]> {
    const [rows] = await this.query<PurchaseVolumeByFactoryRow[]>(`
      SELECT
        ${factoryCodeExpression} AS factoryCode,
        ${factoryNameExpression} AS factoryName,
        COALESCE(SUM(\`${quantityColumnName}\`), 0) / 1000 AS totalVolumeTon
      FROM ${sourceToken}
      GROUP BY ${factoryCodeExpression}
      HAVING factoryCode IS NOT NULL
      ORDER BY totalVolumeTon DESC
    `);

    return rows.map((row) => this.mapFactoryVolumeRow(row));
  }

  async getMonthlyPurchaseVolume(): Promise<MonthlyPurchaseVolumeModel[]> {
    const [rows] = await this.query<MonthlyPurchaseVolumeRow[]>(`
      SELECT
        ${monthExpression} AS month,
        ${factoryCodeExpression} AS factoryCode,
        ${factoryNameExpression} AS factoryName,
        COALESCE(SUM(\`${quantityColumnName}\`), 0) / 1000 AS totalVolumeTon
      FROM ${sourceToken}
      WHERE \`${documentDateColumnName}\` IS NOT NULL
      GROUP BY ${monthExpression}, ${factoryCodeExpression}
      HAVING month IS NOT NULL AND factoryCode IS NOT NULL
      ORDER BY month ASC, factoryCode ASC
    `);

    return rows.map((row) => ({
      ...this.mapFactoryVolumeRow(row),
      month: row.month ?? "",
    }));
  }

  async getMonthlyPurchaseVolumeByMaterial(): Promise<
    MonthlyMaterialPurchaseVolumeModel[]
  > {
    const [rows] = await this.query<MonthlyMaterialPurchaseVolumeRow[]>(`
      SELECT
        ${monthExpression} AS month,
        ${materialExpression} AS materialDescription,
        COALESCE(SUM(\`${quantityColumnName}\`), 0) / 1000 AS totalVolumeTon
      FROM ${sourceToken}
      WHERE \`${documentDateColumnName}\` IS NOT NULL
      GROUP BY ${monthExpression}, ${materialExpression}
      ORDER BY month ASC, materialDescription ASC
    `);

    return rows.map((row) => ({
      materialDescription: row.materialDescription ?? "N/A",
      month: row.month ?? "",
      totalVolumeTon: toNumber(row.totalVolumeTon),
    }));
  }

  async getMaterialVolumeByProvinceAndFactory(): Promise<
    ProvinceMaterialVolumeModel[]
  > {
    const [rows] = await this.query<ProvinceMaterialVolumeRow[]>(`
      SELECT
        ${factoryCodeExpression} AS factoryCode,
        COALESCE(NULLIF(TRIM(\`Province Name\`), ''), 'N/A') AS provinceName,
        COALESCE(NULLIF(TRIM(\`Material Description\`), ''), 'N/A') AS materialDescription,
        COALESCE(SUM(\`${quantityColumnName}\`), 0) / 1000 AS totalVolumeTon
      FROM ${sourceToken}
      GROUP BY
        ${factoryCodeExpression},
        COALESCE(NULLIF(TRIM(\`Province Name\`), ''), 'N/A'),
        COALESCE(NULLIF(TRIM(\`Material Description\`), ''), 'N/A')
      HAVING factoryCode IS NOT NULL
      ORDER BY factoryCode ASC, provinceName ASC, totalVolumeTon DESC
    `);

    return rows.map((row) => ({
      factoryCode: row.factoryCode ?? "N/A",
      provinceName: row.provinceName ?? "-",
      materialDescription: row.materialDescription ?? "N/A",
      totalVolumeTon: toNumber(row.totalVolumeTon),
    }));
  }

  async getMaterialVolumeByAreaAndFactory(
    areaType: "district" | "subdistrict",
  ): Promise<AreaMaterialVolumeModel[]> {
    const province = "NULLIF(TRIM(`Province Name`), '')";
    const district = "NULLIF(TRIM(`District Name`), '')";
    const subdistrict = "NULLIF(TRIM(`Origin Name`), '')";
    const includeSubdistrict = areaType === "subdistrict";
    const [rows] = await this.query<AreaMaterialVolumeRow[]>(`
      SELECT
        ${factoryCodeExpression} AS factoryCode,
        ${province} AS provinceName,
        ${district} AS districtName,
        ${includeSubdistrict ? subdistrict : "NULL"} AS subdistrictName,
        ${materialExpression} AS materialDescription,
        COALESCE(SUM(\`${quantityColumnName}\`), 0) / 1000 AS totalVolumeTon
      FROM ${sourceToken}
      GROUP BY
        ${factoryCodeExpression}, ${province}, ${district},
        ${includeSubdistrict ? `${subdistrict},` : ""}
        ${materialExpression}
      HAVING factoryCode IS NOT NULL
        AND provinceName IS NOT NULL
        AND districtName IS NOT NULL
        ${includeSubdistrict ? "AND subdistrictName IS NOT NULL" : ""}
      ORDER BY provinceName ASC, districtName ASC, subdistrictName ASC, totalVolumeTon DESC
    `);

    return rows.map((row) => ({
      factoryCode: row.factoryCode ?? "N/A",
      provinceName: row.provinceName ?? "-",
      districtName: row.districtName ?? "-",
      subdistrictName: row.subdistrictName ?? undefined,
      materialDescription: row.materialDescription ?? "N/A",
      totalVolumeTon: toNumber(row.totalVolumeTon),
    }));
  }

  // Every province's volume down to subdistrict and rubber type, for the
  // source map. Like the province ranking, only lines with a factory count.
  // The Thai names place each area on the map, as they match its shapes
  // better than the English ones.
  async getSourceAreaVolumes(): Promise<SourceAreaVolumeModel[]> {
    const province = "NULLIF(TRIM(`Province Name`), '')";
    const district = "NULLIF(TRIM(`District Name`), '')";
    const subdistrict = "NULLIF(TRIM(`Origin Name`), '')";
    const provinceLocal = "NULLIF(TRIM(`Province Name Local`), '')";
    const districtLocal = "NULLIF(TRIM(`District Name Local`), '')";
    const subdistrictLocal = "NULLIF(TRIM(`Origin Name Local`), '')";
    const [rows] = await this.query<SourceAreaVolumeRow[]>(`
      SELECT
        ${province} AS provinceName,
        ${district} AS districtName,
        ${subdistrict} AS subdistrictName,
        ${provinceLocal} AS provinceNameLocal,
        ${districtLocal} AS districtNameLocal,
        ${subdistrictLocal} AS subdistrictNameLocal,
        ${materialExpression} AS materialDescription,
        COALESCE(SUM(\`${quantityColumnName}\`), 0) / 1000 AS totalVolumeTon
      FROM ${sourceToken}
      WHERE ${factoryCodeExpression} IS NOT NULL AND ${province} IS NOT NULL
      GROUP BY ${province}, ${district}, ${subdistrict}, ${provinceLocal},
        ${districtLocal}, ${subdistrictLocal}, ${materialExpression}
      HAVING totalVolumeTon <> 0
    `);

    return rows.map((row) => ({
      provinceName: row.provinceName ?? "-",
      districtName: row.districtName,
      subdistrictName: row.subdistrictName,
      provinceNameLocal: row.provinceNameLocal,
      districtNameLocal: row.districtNameLocal,
      subdistrictNameLocal: row.subdistrictNameLocal,
      materialDescription: row.materialDescription ?? "N/A",
      totalVolumeTon: toNumber(row.totalVolumeTon),
    }));
  }

  async getProvinceSourceVolumes(): Promise<ProvinceSourceVolumeModel[]> {
    const [rows] = await this.query<ProvinceSourceVolumeRow[]>(`
      SELECT
        ${factoryCodeExpression} AS factoryCode,
        ${factoryNameExpression} AS factoryName,
        COALESCE(NULLIF(TRIM(\`Province Name\`), ''), 'N/A') AS provinceName,
        COALESCE(SUM(\`${quantityColumnName}\`), 0) / 1000 AS totalVolumeTon
      FROM ${sourceToken}
      GROUP BY ${factoryCodeExpression}, COALESCE(NULLIF(TRIM(\`Province Name\`), ''), 'N/A')
      HAVING factoryCode IS NOT NULL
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
}
