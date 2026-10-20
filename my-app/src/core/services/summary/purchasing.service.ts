import type { RowDataPacket } from "mysql2";
import { DashboardStatModel } from "@/src/core/models/dashboard/dashboardStat.model";
import type { MonthlyPurchaseVolumeModel } from "@/src/core/models/dashboard/monthlyVolume.model";
import type { ProvinceSourceVolumeModel } from "@/src/core/models/dashboard/provinceVolume.model";
import type { PurchaseVolumeByFactoryModel } from "@/src/core/models/dashboard/factoryVolume.model";
import type { ProvinceMaterialVolumeModel } from "@/src/core/models/dashboard/provinceMaterialVolume.model";
import type { MaterialVolumeModel } from "@/src/core/models/dashboard/dashboardFilter.model";
import { getDictionary } from "@/src/i18n/dictionary";
import {
  decimalFormatter,
  integerFormatter,
  toNumber,
} from "@/src/lib/formatters";
import type { LanguageMode } from "@/src/lib/navigation";
import {
  sourceToken,
  quantityColumnName,
  postingDateColumnName,
  monthExpression,
  factoryCodeExpression,
  factoryNameExpression,
  materialExpression,
} from "./sql";
import { MaterialQueryService } from "./materialQuery";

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

  async getSummaryStats(language: LanguageMode = "th") {
    const t = getDictionary(language).pages.purchasing;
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
      new DashboardStatModel({
        id: "total-volume",
        value: decimalFormatter.format(toNumber(summary?.totalVolumeTon)),
        unit: t.kpiTotalVolume.unit,
        label: t.kpiTotalVolume.label,
        description: t.kpiTotalVolume.description,
        tone: "accent",
      }),
      new DashboardStatModel({
        id: "vendor-count",
        value: integerFormatter.format(toNumber(summary?.vendorCount)),
        unit: t.kpiVendorCount.unit,
        label: t.kpiVendorCount.label,
        description: t.kpiVendorCount.description,
        tone: "success",
      }),
      new DashboardStatModel({
        id: "province-count",
        value: integerFormatter.format(toNumber(summary?.provinceCount)),
        unit: t.kpiProvinceCount.unit,
        label: t.kpiProvinceCount.label,
        description: t.kpiProvinceCount.description,
        tone: "warning",
      }),
      new DashboardStatModel({
        id: "factory-count",
        value: integerFormatter.format(toNumber(summary?.factoryCount)),
        unit: t.kpiFactoryCount.unit,
        label: t.kpiFactoryCount.label,
        description: t.kpiFactoryCount.description,
        tone: "danger",
      }),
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
