import type { RowDataPacket } from "mysql2";
import type {
  ShareBreakdownModel,
  ShareDrilldownModel,
  MonthlyTripModel,
} from "@/src/core/models/dashboard/shareDrilldown.model";

import { DocumentQueryService } from "./documentQuery";
import {
  documentDateColumnName,
  factoryCodeExpression,
  quantityColumnName,
  sourceToken,
  vendorKeyExpression,
  vendorNameExpression,
} from "./sql";

import { toNumber } from "@/src/lib/formatters";

type BreakdownRow = RowDataPacket & {
  ownerKey: string | null;
  name: string | null;
  totalVolumeTon: number | string | null;
};

type TripRow = RowDataPacket & {
  ownerKey: string | null;
  month: string | null;
  trips: number | string | null;
  totalVolumeTon: number | string | null;
};

type Owner = {
  // Groups the lines into owners (vendors or provinces).
  key: string;
  // Only lines that count towards the owner ranking.
  rankFilter: string;
  // The other side of the breakdown and its display name.
  partKey: string;
  partName: string;
};

// Matches the province names the ranking page groups by.
const provinceKeyExpression =
  "COALESCE(NULLIF(TRIM(`Province Name`), ''), 'N/A')";
const documentExpression = "NULLIF(TRIM(`Material Document`), '')";
const quantity = `\`${quantityColumnName}\``;

const owners: Record<"vendor" | "province", Owner> = {
  vendor: {
    key: vendorKeyExpression,
    rankFilter: "1 = 1",
    partKey: provinceKeyExpression,
    partName: provinceKeyExpression,
  },
  province: {
    key: provinceKeyExpression,
    // The province ranking leaves out lines without a factory.
    rankFilter: `${factoryCodeExpression} IS NOT NULL`,
    partKey: vendorKeyExpression,
    partName: `COALESCE(${vendorNameExpression}, ${vendorKeyExpression})`,
  },
};

// The ranking groups names exactly as written ("Surat Thani" and
// "SURAT THANI" are two provinces), so the join compares them as binary too.
// The top vendors or provinces by volume, read per material document so a
// delivery (one document) can be counted.
const topOwnerCte = (owner: Owner) => `
  WITH top_owner AS (
    SELECT ownerKey AS topKey FROM (
      SELECT ${owner.key} AS ownerKey, SUM(${quantity}) AS volume
      FROM ${sourceToken}
      WHERE ${owner.rankFilter}
      GROUP BY ${owner.key}
      HAVING ownerKey IS NOT NULL
      ORDER BY volume DESC
      LIMIT ?
    ) AS ranked_owner
  )
`;

// Breaks the top vendors down by province and the top provinces by vendor,
// and counts their deliveries per month.
export class ShareDrilldownService extends DocumentQueryService {
  getVendorDrilldown(limit: number) {
    return this.getDrilldown(owners.vendor, limit);
  }

  getProvinceDrilldown(limit: number) {
    return this.getDrilldown(owners.province, limit);
  }

  private async getDrilldown(
    owner: Owner,
    limit: number,
  ): Promise<ShareDrilldownModel> {
    const [breakdown, trips] = await Promise.all([
      this.getBreakdown(owner, limit),
      this.getMonthlyTrips(owner, limit),
    ]);

    return { breakdown, trips };
  }

  private async getBreakdown(
    owner: Owner,
    limit: number,
  ): Promise<ShareBreakdownModel[]> {
    const [rows] = await this.query<BreakdownRow[]>(
      `
        ${topOwnerCte(owner)}
        SELECT
          ${owner.key} AS ownerKey,
          ${owner.partKey} AS partKey,
          ${owner.partName} AS name,
          COALESCE(SUM(${quantity}), 0) / 1000 AS totalVolumeTon
        FROM ${sourceToken}
        INNER JOIN top_owner ON CAST(top_owner.topKey AS BINARY) = CAST(${owner.key} AS BINARY)
        WHERE ${owner.rankFilter}
        GROUP BY ${owner.key}, ${owner.partKey}
        HAVING partKey IS NOT NULL AND totalVolumeTon > 0
        ORDER BY ownerKey ASC, totalVolumeTon DESC
      `,
      [limit],
    );

    return rows.map((row) => ({
      ownerKey: row.ownerKey ?? "",
      name: row.name ?? "-",
      totalVolumeTon: toNumber(row.totalVolumeTon),
    }));
  }

  // A delivery is one material document whose lines net to more than zero,
  // so a cancelled delivery and its return document are not counted.
  private async getMonthlyTrips(
    owner: Owner,
    limit: number,
  ): Promise<MonthlyTripModel[]> {
    const [rows] = await this.query<TripRow[]>(
      `
        ${topOwnerCte(owner)}
        SELECT
          ownerKey,
          month,
          COUNT(*) AS trips,
          SUM(documentQuantity) / 1000 AS totalVolumeTon
        FROM (
          SELECT
            ${owner.key} AS ownerKey,
            DATE_FORMAT(MIN(\`${documentDateColumnName}\`), '%Y-%m') AS month,
            SUM(${quantity}) AS documentQuantity
          FROM ${sourceToken}
          INNER JOIN top_owner ON CAST(top_owner.topKey AS BINARY) = CAST(${owner.key} AS BINARY)
          WHERE ${owner.rankFilter} AND ${documentExpression} IS NOT NULL
          GROUP BY ${owner.key}, ${documentExpression}
          HAVING documentQuantity > 0
        ) AS delivery
        WHERE month IS NOT NULL
        GROUP BY ownerKey, month
        ORDER BY ownerKey ASC, month ASC
      `,
      [limit],
    );

    return rows.map((row) => ({
      ownerKey: row.ownerKey ?? "",
      month: row.month ?? "",
      trips: toNumber(row.trips),
      totalVolumeTon: toNumber(row.totalVolumeTon),
    }));
  }
}
