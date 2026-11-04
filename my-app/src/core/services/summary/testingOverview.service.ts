import type { RowDataPacket } from "mysql2";
import type {
  MaterialQualityOverviewModel,
  MaterialTestingFactoryOverviewModel,
  MaterialTestingVendorOverviewModel,
} from "@/src/core/models/dashboard/qualityRisk.model";

import { MaterialQueryService } from "./materialQuery";
import {
  documentTestColumns,
  hasOtherTestPredicate,
  materialDocumentExpression,
  testSummaryColumns,
  testedDocumentPredicate,
  toTestResults,
  type QualitySummaryRow,
} from "./qualityTests";
import {
  factoryCodeExpression,
  factoryNameExpression,
  quantityColumnName,
  sourceToken,
  vendorKeyExpression,
  vendorNameExpression,
} from "./sql";

import { toNumber } from "@/src/lib/formatters";

type DbNumber = number | string | null;

type OverviewRow = RowDataPacket & QualitySummaryRow & { totalCount: DbNumber };

type FactoryOverviewRow = OverviewRow & {
  factoryCode: string | null;
  factoryName: string | null;
  otherTestDocumentCount: DbNumber;
  testedDocumentCount: DbNumber;
};

type VendorOverviewRow = OverviewRow & {
  vendorKey: string | null;
  vendorName: string | null;
  totalVolumeTon: DbNumber;
  testedDocumentCount: DbNumber;
};

// How much of the purchased material was lab tested, overall and by factory
// or vendor. Lines are averaged per document first, so a document counts once.
export class TestingOverviewService extends MaterialQueryService {
  // Every test in one pass; separate UNION branches make MariaDB rebuild the
  // per-document table for each test.
  async getMaterialQualityOverview(): Promise<MaterialQualityOverviewModel[]> {
    const [[overview]] = await this.query<OverviewRow[]>(`
      WITH document_quality AS (
        SELECT
          ${materialDocumentExpression} AS materialDocument,
          ${documentTestColumns}
        FROM ${sourceToken}
        GROUP BY ${materialDocumentExpression}
        HAVING materialDocument IS NOT NULL
      )
      SELECT
        COUNT(*) AS totalCount,
        ${testSummaryColumns}
      FROM document_quality
    `);

    return toTestResults(overview, toNumber(overview?.totalCount));
  }

  async getMaterialTestingOverviewByFactory(): Promise<
    MaterialTestingFactoryOverviewModel[]
  > {
    const [rows] = await this.query<FactoryOverviewRow[]>(`
      WITH document_quality AS (
        SELECT
          ${factoryCodeExpression} AS factoryCode,
          ${factoryNameExpression} AS factoryName,
          ${materialDocumentExpression} AS materialDocument,
          ${documentTestColumns}
        FROM ${sourceToken}
        GROUP BY ${factoryCodeExpression}, ${materialDocumentExpression}
        HAVING factoryCode IS NOT NULL AND materialDocument IS NOT NULL
      )
      SELECT
        factoryCode,
        MIN(factoryName) AS factoryName,
        SUM(CASE WHEN ${hasOtherTestPredicate} THEN 1 ELSE 0 END) AS otherTestDocumentCount,
        SUM(CASE WHEN ${testedDocumentPredicate} THEN 1 ELSE 0 END) AS testedDocumentCount,
        COUNT(*) AS totalCount,
        ${testSummaryColumns}
      FROM document_quality
      GROUP BY factoryCode
      ORDER BY factoryCode ASC
    `);

    return rows.map((row) => {
      const factoryCode = row.factoryCode ?? "N/A";
      const totalCount = toNumber(row.totalCount);

      return {
        factoryCode,
        factoryLabel: this.formatFactoryLabel(factoryCode, row.factoryName),
        otherTestDocumentCount: toNumber(row.otherTestDocumentCount),
        testedDocumentCount: toNumber(row.testedDocumentCount),
        totalCount,
        tests: toTestResults(row, totalCount),
      };
    });
  }

  async getMaterialTestingOverviewByVendor(
    limit = 15,
  ): Promise<MaterialTestingVendorOverviewModel[]> {
    const [rows] = await this.query<VendorOverviewRow[]>(
      `
        WITH document_quality AS (
          SELECT
            ${vendorKeyExpression} AS vendorKey,
            COALESCE(${vendorNameExpression}, ${vendorKeyExpression}) AS vendorName,
            ${materialDocumentExpression} AS materialDocument,
            COALESCE(SUM(\`${quantityColumnName}\`), 0) / 1000 AS totalVolumeTon,
            ${documentTestColumns}
          FROM ${sourceToken}
          GROUP BY ${vendorKeyExpression}, ${materialDocumentExpression}
          HAVING vendorKey IS NOT NULL AND materialDocument IS NOT NULL
        )
        SELECT
          vendorKey,
          MIN(vendorName) AS vendorName,
          COALESCE(SUM(totalVolumeTon), 0) AS totalVolumeTon,
          SUM(CASE WHEN ${testedDocumentPredicate} THEN 1 ELSE 0 END) AS testedDocumentCount,
          COUNT(*) AS totalCount,
          ${testSummaryColumns}
        FROM document_quality
        GROUP BY vendorKey
        ORDER BY totalVolumeTon DESC, vendorName ASC
        LIMIT ?
      `,
      [limit],
    );

    return rows.map((row) => {
      const totalCount = toNumber(row.totalCount);

      return {
        vendorKey: row.vendorKey ?? "N/A",
        vendorName: row.vendorName ?? "-",
        testedDocumentCount: toNumber(row.testedDocumentCount),
        totalVolumeTon: toNumber(row.totalVolumeTon),
        totalCount,
        tests: toTestResults(row, totalCount),
      };
    });
  }
}
