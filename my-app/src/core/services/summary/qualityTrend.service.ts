import type { RowDataPacket } from "mysql2";
import type {
  MonthlyGroupedQualityModel,
  MonthlyMaterialQualityModel,
} from "@/src/core/models/dashboard/qualityRisk.model";

import { MaterialQueryService } from "./materialQuery";
import {
  documentTestColumns,
  materialDocumentExpression,
  testSummaryColumns,
  toTestTrendResults,
  type QualitySummaryRow,
} from "./qualityTests";
import {
  documentDateColumnName,
  materialExpression,
  monthExpression,
  sourceToken,
} from "./sql";

import { toNumber } from "@/src/lib/formatters";

type MonthlyQualityRow = RowDataPacket &
  QualitySummaryRow & {
    month: string | null;
    totalCount: number | string | null;
  };

type MonthlyGroupedQualityRow = MonthlyQualityRow & {
  groupKey: string | null;
};

// Each lab test month by month: how many documents were tested, and the result.
export class QualityTrendService extends MaterialQueryService {
  async getMonthlyMaterialQuality(): Promise<MonthlyMaterialQualityModel[]> {
    const [rows] = await this.query<MonthlyQualityRow[]>(this.monthlySql(null));

    return rows.flatMap(({ month, ...row }) =>
      month
        ? toTestTrendResults(row, toNumber(row.totalCount)).map((test) => ({
            month,
            ...test,
          }))
        : [],
    );
  }

  async getMonthlyQualityByMaterial(): Promise<MonthlyGroupedQualityModel[]> {
    const [rows] = await this.query<MonthlyGroupedQualityRow[]>(
      this.monthlySql(materialExpression),
    );

    return rows.flatMap(({ month, groupKey, ...row }) => {
      if (!month || !groupKey) return [];
      const documentCount = toNumber(row.totalCount);

      return toTestTrendResults(row, documentCount).map((test) => ({
        month,
        groupKey,
        groupLabel: groupKey,
        documentCount,
        ...test,
      }));
    });
  }

  // Lines are first averaged per document, so a document with many lines
  // counts once; `groupExpression` adds a second grouping such as rubber type.
  private monthlySql(groupExpression: string | null) {
    const group = groupExpression ? `${groupExpression}, ` : "";

    return `
      WITH document_quality AS (
        SELECT
          ${monthExpression} AS month,
          ${groupExpression ? `${groupExpression} AS groupKey,` : ""}
          ${materialDocumentExpression} AS materialDocument,
          ${documentTestColumns}
        FROM ${sourceToken}
        WHERE \`${documentDateColumnName}\` IS NOT NULL
        GROUP BY ${monthExpression}, ${group}${materialDocumentExpression}
        HAVING month IS NOT NULL
          ${groupExpression ? "AND groupKey IS NOT NULL" : ""}
          AND materialDocument IS NOT NULL
      )
      SELECT
        month,
        ${groupExpression ? "groupKey," : ""}
        COUNT(*) AS totalCount,
        ${testSummaryColumns}
      FROM document_quality
      GROUP BY month${groupExpression ? ", groupKey" : ""}
      ORDER BY month ASC${groupExpression ? ", groupKey ASC" : ""}
    `;
  }
}
