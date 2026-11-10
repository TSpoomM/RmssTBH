import type { RowDataPacket } from "mysql2";
import type {
  DrcDimension,
  DrcDrilldownModel,
  DrcEntityMonthModel,
  DrcEntityPartnerModel,
} from "@/src/core/models/dashboard/drcDrilldown.model";

import { MaterialQueryService } from "./materialQuery";
import {
  documentDateColumnName,
  drcQuantityColumnName,
  drcSummaryPredicate,
  drcWeightColumnName,
  factoryCodeExpression,
  factoryNameExpression,
  materialExpression,
  monthExpression,
  sourceToken,
  vendorKeyExpression,
  vendorNameExpression,
} from "./sql";

import { toNumber } from "@/src/lib/formatters";

// Like drc.service.ts: only the lines %DRC counts, weighted by quantity.
const quantity = `\`${drcQuantityColumnName}\``;
const weightedDrc = `SUM(\`${drcWeightColumnName}\`) / NULLIF(SUM(${quantity}), 0)`;

const province = "NULLIF(TRIM(`Province Name`), '')";
const district = "NULLIF(TRIM(`District Name`), '')";
const subdistrict = "NULLIF(TRIM(`Origin Name`), '')";

type Dimension = {
  // Groups the lines; matches the pie card's grouping.
  key: string;
  // The display name (an aggregate), shaped like the pie card's names.
  name: string;
  // Lines without this dimension are left out.
  valid: string;
  // How many the pie card ranks; null for every one.
  limit: number | null;
  // The dimension to break a selected entity down by.
  partner: DrcDimension;
};

const areaDimension = (
  fields: string[],
): Pick<Dimension, "key" | "name" | "valid"> => {
  const areaName =
    fields.length === 1 ? fields[0] : `CONCAT_WS(' / ', ${fields.join(", ")})`;

  return {
    key: `UPPER(${areaName})`,
    name: `MIN(${areaName})`,
    valid: fields.map((field) => `${field} IS NOT NULL`).join(" AND "),
  };
};

const factoryName = `COALESCE(CONCAT(NULLIF(TRIM(MIN(${factoryNameExpression})), ''), ' (', ${factoryCodeExpression}, ')'), ${factoryCodeExpression})`;

const dimensions: Record<DrcDimension, Dimension> = {
  vendor: {
    key: vendorKeyExpression,
    name: `COALESCE(${vendorNameExpression}, ${vendorKeyExpression})`,
    valid: `${vendorKeyExpression} IS NOT NULL`,
    limit: 10,
    partner: "province",
  },
  factory: {
    key: factoryCodeExpression,
    name: factoryName,
    valid: `${factoryCodeExpression} IS NOT NULL`,
    limit: null,
    partner: "vendor",
  },
  material: {
    key: materialExpression,
    name: `MIN(${materialExpression})`,
    valid: "1 = 1",
    limit: null,
    partner: "vendor",
  },
  province: { ...areaDimension([province]), limit: 10, partner: "vendor" },
  district: {
    ...areaDimension([district, province]),
    limit: 10,
    partner: "vendor",
  },
  subdistrict: {
    ...areaDimension([subdistrict, district, province]),
    limit: 10,
    partner: "vendor",
  },
};

// Partners shown per entity.
const partnerLimit = 10;

type MonthRow = RowDataPacket & {
  name: string | null;
  month: string | null;
  totalVolumeTon: number | string | null;
  averageDrc: number | string | null;
};

type PartnerRow = RowDataPacket & {
  name: string | null;
  partnerName: string | null;
  totalVolumeTon: number | string | null;
  averageDrc: number | string | null;
};

// The entities a pie card shows, ranked the same way (by %DRC volume, then
// key), with the name the card shows.
const topEntityCte = (dimension: Dimension) => `
  WITH top_entity AS (
    SELECT
      ${dimension.key} AS entityKey,
      ${dimension.name} AS entityName,
      SUM(${quantity}) AS volume
    FROM ${sourceToken}
    WHERE ${drcSummaryPredicate} AND ${dimension.valid}
    GROUP BY ${dimension.key}
    HAVING entityKey IS NOT NULL AND SUM(${quantity}) > 0
    ORDER BY volume DESC, entityKey ASC
    ${dimension.limit === null ? "" : "LIMIT ?"}
  )
`;

// What the %DRC page's drilldown shows for every entity of a pie card: its
// monthly %DRC, and its biggest partners with their %DRC.
export class DrcDrilldownService extends MaterialQueryService {
  async getDrilldown(name: DrcDimension): Promise<DrcDrilldownModel> {
    const [monthly, partners] = await Promise.all([
      this.getMonthly(dimensions[name]),
      this.getPartners(dimensions[name]),
    ]);

    return { monthly, partners };
  }

  private limitParams(dimension: Dimension) {
    return dimension.limit === null ? [] : [dimension.limit];
  }

  private async getMonthly(
    dimension: Dimension,
  ): Promise<DrcEntityMonthModel[]> {
    const [rows] = await this.query<MonthRow[]>(
      `
        ${topEntityCte(dimension)}
        SELECT
          MIN(top_entity.entityName) AS name,
          ${monthExpression} AS month,
          SUM(${quantity}) / 1000 AS totalVolumeTon,
          ${weightedDrc} AS averageDrc
        FROM ${sourceToken}
        INNER JOIN top_entity ON top_entity.entityKey = ${dimension.key}
        WHERE ${drcSummaryPredicate} AND ${dimension.valid}
          AND \`${documentDateColumnName}\` IS NOT NULL
        GROUP BY top_entity.entityKey, ${monthExpression}
        HAVING SUM(${quantity}) > 0
        ORDER BY name ASC, month ASC
      `,
      this.limitParams(dimension),
    );

    return rows.map((row) => ({
      name: row.name ?? "-",
      month: row.month ?? "",
      totalVolumeTon: toNumber(row.totalVolumeTon),
      averageDrc: toNumber(row.averageDrc),
    }));
  }

  private async getPartners(
    dimension: Dimension,
  ): Promise<DrcEntityPartnerModel[]> {
    const partner = dimensions[dimension.partner];
    const [rows] = await this.query<PartnerRow[]>(
      `
        ${topEntityCte(dimension)}
        SELECT name, partnerName, totalVolumeTon, averageDrc
        FROM (
          SELECT
            MIN(top_entity.entityName) AS name,
            ${partner.name} AS partnerName,
            SUM(${quantity}) / 1000 AS totalVolumeTon,
            ${weightedDrc} AS averageDrc,
            ROW_NUMBER() OVER (
              PARTITION BY top_entity.entityKey
              ORDER BY SUM(${quantity}) DESC
            ) AS partnerRank
          FROM ${sourceToken}
          INNER JOIN top_entity ON top_entity.entityKey = ${dimension.key}
          WHERE ${drcSummaryPredicate} AND ${dimension.valid}
            AND ${partner.valid}
          GROUP BY top_entity.entityKey, ${partner.key}
          HAVING SUM(${quantity}) > 0
        ) AS ranked_partner
        WHERE partnerRank <= ?
        ORDER BY name ASC, partnerRank ASC
      `,
      [...this.limitParams(dimension), partnerLimit],
    );

    return rows.map((row) => ({
      name: row.name ?? "-",
      partnerName: row.partnerName ?? "-",
      totalVolumeTon: toNumber(row.totalVolumeTon),
      averageDrc: toNumber(row.averageDrc),
    }));
  }
}
