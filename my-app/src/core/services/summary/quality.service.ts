import type { RowDataPacket } from "mysql2";
import type {
  MaterialQualityOverviewModel,
  MaterialQualityRiskModel,
  MaterialTestingFactoryOverviewModel,
  MaterialTestingVendorOverviewModel,
} from "@/src/core/models/dashboard/qualityRisk.model";
import { toNumber } from "@/src/lib/formatters";
import {
  sourceToken,
  quantityColumnName,
  factoryCodeExpression,
  factoryNameExpression,
  vendorKeyExpression,
  vendorNameExpression,
} from "./sql";
import { MaterialQueryService } from "./materialQuery";

type MaterialQualityRiskRow = RowDataPacket & {
  provinceName: string | null;
  districtName?: string | null;
  vendorName?: string | null;
  documentCount: number | string | null;
  testedDocumentCount: number | string | null;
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

type MaterialQualityOverviewRow = RowDataPacket & {
  testName: string;
  coveragePercent: number | string | null;
  inspectedCount: number | string | null;
  averageValue: number | string | null;
};

type MaterialTestingFactoryOverviewRow = RowDataPacket & {
  factoryCode: string | null;
  factoryName: string | null;
  otherTestDocumentCount?: number | string | null;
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

type MonthlyFactoryTestingRow = MaterialTestingFactoryOverviewRow & {
  month: string | null;
};

const hasOtherTestExpression =
  "n2 IS NOT NULL OR p0 IS NOT NULL OR p30 IS NOT NULL OR pri IS NOT NULL OR mv IS NOT NULL OR dirt IS NOT NULL OR ash IS NOT NULL";
const testedDocumentPredicate = `drc IS NOT NULL AND (${hasOtherTestExpression})`;
const testedCount = (column: string) =>
  `SUM(CASE WHEN ${testedDocumentPredicate} AND ${column} IS NOT NULL THEN 1 ELSE 0 END)`;
const testedAverage = (column: string) =>
  `AVG(CASE WHEN ${testedDocumentPredicate} THEN ${column} END)`;

export class QualitySummaryService extends MaterialQueryService {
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

  async getMaterialQualityOverview(): Promise<MaterialQualityOverviewModel[]> {
    const [rows] = await this.query<MaterialQualityOverviewRow[]>(`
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
        FROM ${sourceToken}
        GROUP BY NULLIF(TRIM(\`Material Document\`), '')
        HAVING materialDocument IS NOT NULL
      ),
      tested_documents AS (
        SELECT * FROM document_quality
        WHERE ${testedDocumentPredicate}
      ),
      total_documents AS (
        SELECT COUNT(*) AS totalCount
        FROM tested_documents
      )
      SELECT
        'DRC' AS testName,
        COUNT(drc) / NULLIF(MAX(total_documents.totalCount), 0) * 100 AS coveragePercent,
        COUNT(drc) AS inspectedCount,
        AVG(drc) AS averageValue
      FROM tested_documents
      CROSS JOIN total_documents
      UNION ALL
      SELECT
        'Dirt',
        COUNT(dirt) / NULLIF(MAX(total_documents.totalCount), 0) * 100,
        COUNT(dirt),
        AVG(dirt)
      FROM tested_documents
      CROSS JOIN total_documents
      UNION ALL
      SELECT
        'N2',
        COUNT(n2) / NULLIF(MAX(total_documents.totalCount), 0) * 100,
        COUNT(n2),
        AVG(n2)
      FROM tested_documents
      CROSS JOIN total_documents
      UNION ALL
      SELECT
        'P0',
        COUNT(p0) / NULLIF(MAX(total_documents.totalCount), 0) * 100,
        COUNT(p0),
        AVG(p0)
      FROM tested_documents
      CROSS JOIN total_documents
      UNION ALL
      SELECT
        'P30',
        COUNT(p30) / NULLIF(MAX(total_documents.totalCount), 0) * 100,
        COUNT(p30),
        AVG(p30)
      FROM tested_documents
      CROSS JOIN total_documents
      UNION ALL
      SELECT
        'PRI',
        COUNT(pri) / NULLIF(MAX(total_documents.totalCount), 0) * 100,
        COUNT(pri),
        AVG(pri)
      FROM tested_documents
      CROSS JOIN total_documents
      UNION ALL
      SELECT
        'MV',
        COUNT(mv) / NULLIF(MAX(total_documents.totalCount), 0) * 100,
        COUNT(mv),
        AVG(mv)
      FROM tested_documents
      CROSS JOIN total_documents
      UNION ALL
      SELECT
        'Ash',
        COUNT(ash) / NULLIF(MAX(total_documents.totalCount), 0) * 100,
        COUNT(ash),
        AVG(ash)
      FROM tested_documents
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
    const [rows] = await this.query<MaterialTestingFactoryOverviewRow[]>(`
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
        FROM ${sourceToken}
        GROUP BY ${factoryCodeExpression}, NULLIF(TRIM(\`Material Document\`), '')
        HAVING factoryCode IS NOT NULL AND materialDocument IS NOT NULL
      )
      SELECT
        factoryCode,
        MIN(factoryName) AS factoryName,
        SUM(CASE WHEN ${hasOtherTestExpression} THEN 1 ELSE 0 END) AS otherTestDocumentCount,
        SUM(CASE WHEN drc IS NOT NULL AND (${hasOtherTestExpression}) THEN 1 ELSE 0 END) AS testedDocumentCount,
        COUNT(*) AS totalCount,
        ${testedCount("drc")} AS drcInspectedCount,
        ${testedAverage("drc")} AS drcAverageValue,
        ${testedCount("dirt")} AS dirtInspectedCount,
        ${testedAverage("dirt")} AS dirtAverageValue,
        ${testedCount("n2")} AS n2InspectedCount,
        ${testedAverage("n2")} AS n2AverageValue,
        ${testedCount("p0")} AS p0InspectedCount,
        ${testedAverage("p0")} AS p0AverageValue,
        ${testedCount("p30")} AS p30InspectedCount,
        ${testedAverage("p30")} AS p30AverageValue,
        ${testedCount("pri")} AS priInspectedCount,
        ${testedAverage("pri")} AS priAverageValue,
        ${testedCount("mv")} AS mvInspectedCount,
        ${testedAverage("mv")} AS mvAverageValue,
        ${testedCount("ash")} AS ashInspectedCount,
        ${testedAverage("ash")} AS ashAverageValue
      FROM document_quality
      GROUP BY factoryCode
      ORDER BY factoryCode ASC
    `);

    return rows.map((row) => this.mapMaterialTestingFactoryOverviewRow(row));
  }

  async getMaterialTestingOverviewByVendor(
    limit = 15,
  ): Promise<MaterialTestingVendorOverviewModel[]> {
    const [rows] = await this.query<MaterialTestingVendorOverviewRow[]>(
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
          FROM ${sourceToken}
          GROUP BY ${vendorKeyExpression}, NULLIF(TRIM(\`Material Document\`), '')
          HAVING vendorKey IS NOT NULL AND materialDocument IS NOT NULL
        )
        SELECT
          vendorKey,
          MIN(vendorName) AS vendorName,
          COALESCE(SUM(totalVolumeTon), 0) AS totalVolumeTon,
          SUM(CASE WHEN drc IS NOT NULL AND (${hasOtherTestExpression}) THEN 1 ELSE 0 END) AS testedDocumentCount,
          COUNT(*) AS totalCount,
          ${testedCount("drc")} AS drcInspectedCount,
          ${testedAverage("drc")} AS drcAverageValue,
          ${testedCount("dirt")} AS dirtInspectedCount,
          ${testedAverage("dirt")} AS dirtAverageValue,
          ${testedCount("n2")} AS n2InspectedCount,
          ${testedAverage("n2")} AS n2AverageValue,
          ${testedCount("p0")} AS p0InspectedCount,
          ${testedAverage("p0")} AS p0AverageValue,
          ${testedCount("p30")} AS p30InspectedCount,
          ${testedAverage("p30")} AS p30AverageValue,
          ${testedCount("pri")} AS priInspectedCount,
          ${testedAverage("pri")} AS priAverageValue,
          ${testedCount("mv")} AS mvInspectedCount,
          ${testedAverage("mv")} AS mvAverageValue,
          ${testedCount("ash")} AS ashInspectedCount,
          ${testedAverage("ash")} AS ashAverageValue
        FROM document_quality
        GROUP BY vendorKey
        ORDER BY totalVolumeTon DESC, vendorName ASC
        LIMIT ?
      `,
      [limit],
    );

    return rows.map((row) => this.mapMaterialTestingVendorOverviewRow(row));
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

    const [rows] = await this.query<MaterialQualityRiskRow[]>(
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
          FROM ${sourceToken}
          GROUP BY ${areaConfig.groupFields}, NULLIF(TRIM(\`Material Document\`), '')
          HAVING ${areaConfig.having} AND materialDocument IS NOT NULL
        )
        SELECT
          MIN(provinceName) AS provinceName,
          MIN(districtName) AS districtName,
          MIN(vendorName) AS vendorName,
          COUNT(*) AS documentCount,
          SUM(CASE WHEN ${testedDocumentPredicate} THEN 1 ELSE 0 END) AS testedDocumentCount,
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
      testedDocumentCount: toNumber(row.testedDocumentCount),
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

  private mapMaterialTestingFactoryOverviewRow(
    row: MaterialTestingFactoryOverviewRow,
  ): MaterialTestingFactoryOverviewModel {
    const totalCount = toNumber(row.totalCount);
    const testedDocumentCount = toNumber(row.testedDocumentCount);
    const toTest = (
      testName: string,
      inspectedCount: number | string | null,
      averageValue: number | string | null,
    ) => {
      const normalizedInspectedCount = toNumber(inspectedCount);

      return {
        testName,
        coveragePercent:
          testedDocumentCount > 0
            ? (normalizedInspectedCount / testedDocumentCount) * 100
            : 0,
        inspectedCount: normalizedInspectedCount,
        averageValue: toNumber(averageValue),
      };
    };
    const factoryCode = row.factoryCode ?? "N/A";

    return {
      factoryCode,
      factoryLabel: this.formatFactoryLabel(factoryCode, row.factoryName),
      otherTestDocumentCount: toNumber(row.otherTestDocumentCount),
      testedDocumentCount,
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
    const testedDocumentCount = toNumber(row.testedDocumentCount);
    const toTest = (
      testName: string,
      inspectedCount: number | string | null,
      averageValue: number | string | null,
    ) => {
      const normalizedInspectedCount = toNumber(inspectedCount);

      return {
        testName,
        coveragePercent:
          testedDocumentCount > 0
            ? (normalizedInspectedCount / testedDocumentCount) * 100
            : 0,
        inspectedCount: normalizedInspectedCount,
        averageValue: toNumber(averageValue),
      };
    };

    return {
      vendorKey: row.vendorKey ?? "N/A",
      vendorName: row.vendorName ?? "-",
      testedDocumentCount,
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
