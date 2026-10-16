import type { RowDataPacket } from "mysql2";
import type { MaterialDrcSummaryModel } from "@/src/core/models/dashboard/qualityRisk.model";
import type { MonthlyFactoryDrcModel } from "@/src/core/models/dashboard/monthlyTrend.model";
import { toNumber } from "@/src/lib/formatters";
import {
  sourceToken,
  quantityColumnName,
  postingDateColumnName,
  monthExpression,
  factoryCodeExpression,
  factoryNameExpression,
  vendorKeyExpression,
  vendorNameExpression,
} from "./sql";
import { MaterialQueryService } from "./materialQuery";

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

export class DrcSummaryService extends MaterialQueryService {
  async getMaterialDrcByVendor(limit = 10): Promise<MaterialDrcSummaryModel[]> {
    const [rows] = await this.query<MaterialDrcSummaryRow[]>(
      `
        WITH vendor_totals AS (
          SELECT
            ${vendorKeyExpression} AS vendorKey,
            ${vendorNameExpression} AS vendorName,
            COALESCE(SUM(\`${quantityColumnName}\`), 0) / 1000 AS totalVolumeTon
          FROM ${sourceToken}
          WHERE \`DRC\` BETWEEN 1 AND 100
          GROUP BY ${vendorKeyExpression}
          HAVING vendorKey IS NOT NULL AND SUM(\`${quantityColumnName}\`) > 0
          ORDER BY totalVolumeTon DESC
          LIMIT ?
        )
        SELECT
          ${vendorKeyExpression} AS vendorKey,
          COALESCE(MIN(vendor_totals.vendorName), ${vendorKeyExpression}) AS name,
          COALESCE(NULLIF(TRIM(\`Material Description\`), ''), 'N/A') AS materialDescription,
          COALESCE(SUM(\`${quantityColumnName}\`), 0) / 1000 AS totalVolumeTon,
          SUM(\`DRC\` * \`${quantityColumnName}\`) /
            NULLIF(SUM(\`${quantityColumnName}\`), 0) AS averageDrc
        FROM ${sourceToken}
        INNER JOIN vendor_totals
          ON vendor_totals.vendorKey = ${vendorKeyExpression}
        WHERE \`DRC\` BETWEEN 1 AND 100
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
        SUM(\`DRC\` * \`${quantityColumnName}\`) /
          NULLIF(SUM(\`${quantityColumnName}\`), 0) AS averageDrc
      FROM ${sourceToken}
      WHERE \`DRC\` BETWEEN 1 AND 100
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
        SUM(\`DRC\` * \`${quantityColumnName}\`) /
          NULLIF(SUM(\`${quantityColumnName}\`), 0) AS averageDrc
      FROM ${sourceToken}
      WHERE \`DRC\` BETWEEN 1 AND 100
        AND \`${postingDateColumnName}\` IS NOT NULL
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
