import type { RowDataPacket } from "mysql2";
import type {
  MaterialQualityAreaType,
  MaterialQualityRiskModel,
} from "@/src/core/models/dashboard/qualityRisk.model";

import { DocumentQueryService } from "./documentQuery";
import {
  documentTestColumns,
  materialDocumentExpression,
  qualityTests,
  testAverageColumns,
  testedDocumentPredicate,
  weightedTestAverage,
  type QualityAverageRow,
} from "./qualityTests";
import {
  districtExpression,
  lineCountColumnName,
  provinceExpression,
  quantityColumnName,
  regionExpression,
  sourceToken,
  subdistrictExpression,
  vendorKeyExpression,
  vendorNameExpression,
} from "./sql";

import { toNumber } from "@/src/lib/formatters";

type DbNumber = number | string | null;

type QualityRiskRow = RowDataPacket &
  QualityAverageRow & {
    regionName: string | null;
    provinceName: string | null;
    districtName: string | null;
    subdistrictName: string | null;
    vendorName: string | null;
    documentCount: DbNumber;
    testedDocumentCount: DbNumber;
    totalVolumeTon: DbNumber;
    sampleCount: DbNumber;
  };

type AreaConfig = {
  /** Columns naming the area; the others are selected as NULL. */
  names: Partial<
    Record<
      | "regionName"
      | "provinceName"
      | "districtName"
      | "subdistrictName"
      | "vendorName",
      string
    >
  >;
  orderBy: string;
};

// Areas rank by their quantity-weighted %DRC.
const drcAverage = weightedTestAverage("drc");

const areaConfigs: Record<MaterialQualityAreaType, AreaConfig> = {
  region: {
    names: { regionName: regionExpression },
    orderBy: `${drcAverage} DESC, regionName ASC`,
  },
  province: {
    names: { provinceName: provinceExpression },
    orderBy: `${drcAverage} DESC, provinceName ASC`,
  },
  district: {
    names: {
      provinceName: provinceExpression,
      districtName: districtExpression,
    },
    orderBy: `${drcAverage} DESC, provinceName ASC, districtName ASC`,
  },
  subdistrict: {
    names: {
      provinceName: provinceExpression,
      districtName: districtExpression,
      subdistrictName: subdistrictExpression,
    },
    orderBy: `${drcAverage} DESC, provinceName ASC, districtName ASC, subdistrictName ASC`,
  },
  vendor: {
    names: {
      vendorName: `COALESCE(${vendorNameExpression}, ${vendorKeyExpression})`,
    },
    orderBy: "totalVolumeTon DESC, vendorName ASC",
  },
};

const nameColumns = [
  "regionName",
  "provinceName",
  "districtName",
  "subdistrictName",
  "vendorName",
] as const;

// Average lab results by where the rubber came from, or who sold it.
export class QualityRiskService extends DocumentQueryService {
  async getMaterialQualityRisk(
    limit: number | null = 10,
  ): Promise<Record<MaterialQualityAreaType, MaterialQualityRiskModel[]>> {
    const areaTypes: MaterialQualityAreaType[] = [
      "region",
      "province",
      "district",
      "subdistrict",
      "vendor",
    ];
    const results = await Promise.all(
      areaTypes.map((areaType) => this.getQualityRows(areaType, limit)),
    );

    return Object.fromEntries(
      areaTypes.map((areaType, index) => [areaType, results[index]]),
    ) as Record<MaterialQualityAreaType, MaterialQualityRiskModel[]>;
  }

  private async getQualityRows(
    areaType: MaterialQualityAreaType,
    limit: number | null,
  ): Promise<MaterialQualityRiskModel[]> {
    const { names, orderBy } = areaConfigs[areaType];
    // Vendors group by their key; areas group by their names.
    const groupFields =
      areaType === "vendor"
        ? vendorKeyExpression
        : Object.values(names).join(", ");
    const named = nameColumns.filter((column) => names[column]);
    const [rows] = await this.query<QualityRiskRow[]>(
      `
        WITH document_quality AS (
          SELECT
            ${nameColumns.map((column) => `${names[column] ?? "NULL"} AS ${column}`).join(",\n")},
            ${materialDocumentExpression} AS materialDocument,
            COALESCE(SUM(\`${quantityColumnName}\`), 0) / 1000 AS totalVolumeTon,
            SUM(\`${lineCountColumnName}\`) AS sampleCount,
            ${documentTestColumns}
          FROM ${sourceToken}
          GROUP BY ${groupFields}, ${materialDocumentExpression}
          HAVING ${named.map((column) => `${column} IS NOT NULL`).join(" AND ")}
            AND materialDocument IS NOT NULL
        )
        SELECT
          ${nameColumns.map((column) => `MIN(${column}) AS ${column}`).join(",\n")},
          COUNT(*) AS documentCount,
          SUM(CASE WHEN ${testedDocumentPredicate} THEN 1 ELSE 0 END) AS testedDocumentCount,
          COALESCE(SUM(totalVolumeTon), 0) AS totalVolumeTon,
          SUM(sampleCount) AS sampleCount,
          ${testAverageColumns}
        FROM document_quality
        GROUP BY ${named.join(", ")}
        ORDER BY ${orderBy}
        ${limit ? "LIMIT ?" : ""}
      `,
      limit ? [limit] : [],
    );

    return rows.map((row) => ({
      areaType,
      regionName: row.regionName ?? undefined,
      provinceName: row.provinceName ?? "-",
      districtName: row.districtName ?? undefined,
      subdistrictName: row.subdistrictName ?? undefined,
      vendorName: row.vendorName ?? undefined,
      documentCount: toNumber(row.documentCount),
      testedDocumentCount: toNumber(row.testedDocumentCount),
      totalVolumeTon: toNumber(row.totalVolumeTon),
      sampleCount: toNumber(row.sampleCount),
      ...(Object.fromEntries(
        qualityTests.map(({ key }) => [key, toNumber(row[key])]),
      ) as Record<(typeof qualityTests)[number]["key"], number>),
    }));
  }
}
