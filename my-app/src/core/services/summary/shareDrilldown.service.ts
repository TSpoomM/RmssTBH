import type { RowDataPacket } from "mysql2";
import type {
  ShareBreakdownModel,
  ShareDrilldownModel,
  ShareKind,
} from "@/src/core/models/dashboard/shareDrilldown.model";

import { MaterialQueryService } from "./materialQuery";
import {
  factoryCodeExpression,
  factoryNameExpression,
  materialExpression,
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

type View = {
  // Groups the lines into owners or parts.
  key: string;
  // The display name (an aggregate).
  name: string;
  // Only lines that count towards this view's owner ranking.
  rankFilter: string;
};

// Matches the province names the ranking page groups by.
const provinceKeyExpression =
  "COALESCE(NULLIF(TRIM(`Province Name`), ''), 'N/A')";
const quantity = `\`${quantityColumnName}\``;
// Like the factory list: "name (code)", or the code alone.
const factoryLabelExpression = `COALESCE(CONCAT(NULLIF(TRIM(MIN(${factoryNameExpression})), ''), ' (', ${factoryCodeExpression}, ')'), ${factoryCodeExpression})`;

const shareKinds: ShareKind[] = ["vendor", "province", "factory", "material"];

const views: Record<ShareKind, View> = {
  vendor: {
    key: vendorKeyExpression,
    name: `COALESCE(${vendorNameExpression}, ${vendorKeyExpression})`,
    rankFilter: "1 = 1",
  },
  // The province ranking leaves out lines without a factory.
  province: {
    key: provinceKeyExpression,
    name: `MIN(${provinceKeyExpression})`,
    rankFilter: `${factoryCodeExpression} IS NOT NULL`,
  },
  factory: {
    key: factoryCodeExpression,
    name: factoryLabelExpression,
    rankFilter: `${factoryCodeExpression} IS NOT NULL`,
  },
  // Like the factory totals, a rubber type counts only lines with a factory.
  material: {
    key: materialExpression,
    name: `MIN(${materialExpression})`,
    rankFilter: `${factoryCodeExpression} IS NOT NULL`,
  },
};

// Every factory and rubber type is listed, so the limit only has to exceed their number.
const allOwners = 1000;

// The ranking groups names exactly as written ("Surat Thani" and
// "SURAT THANI" are two provinces), so the join compares them as binary too.
// The top owners by volume.
const topOwnerCte = (owner: View) => `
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

// Breaks each listed owner (a top vendor or province, a factory or a rubber
// type) down by the other three views, so picking one shows where its
// rubber comes from, where it goes, what it is and who sells it.
export class ShareDrilldownService extends MaterialQueryService {
  getVendorDrilldown(limit: number) {
    return this.getDrilldown("vendor", limit);
  }

  getProvinceDrilldown(limit: number) {
    return this.getDrilldown("province", limit);
  }

  getFactoryDrilldown() {
    return this.getDrilldown("factory", allOwners);
  }

  getMaterialDrilldown() {
    return this.getDrilldown("material", allOwners);
  }

  // Every rubber type's volume, the list the material drilldown picks from.
  async getMaterialVolumes(): Promise<ShareBreakdownModel[]> {
    const [rows] = await this.query<BreakdownRow[]>(`
      SELECT
        ${materialExpression} AS ownerKey,
        ${materialExpression} AS name,
        COALESCE(SUM(${quantity}), 0) / 1000 AS totalVolumeTon
      FROM ${sourceToken}
      WHERE ${views.material.rankFilter}
      GROUP BY ${materialExpression}
      HAVING totalVolumeTon > 0
      ORDER BY totalVolumeTon DESC
    `);

    return rows.map((row) => ({
      ownerKey: row.ownerKey ?? "",
      name: row.name ?? "N/A",
      totalVolumeTon: toNumber(row.totalVolumeTon),
    }));
  }

  private async getDrilldown(
    owner: ShareKind,
    limit: number,
  ): Promise<ShareDrilldownModel> {
    const parts = shareKinds.filter((kind) => kind !== owner);
    const breakdowns = await Promise.all(
      parts.map((part) => this.getBreakdown(views[owner], views[part], limit)),
    );

    return Object.fromEntries(
      parts.map((part, index) => [part, breakdowns[index]]),
    );
  }

  private async getBreakdown(
    owner: View,
    part: View,
    limit: number,
  ): Promise<ShareBreakdownModel[]> {
    const [rows] = await this.query<BreakdownRow[]>(
      `
        ${topOwnerCte(owner)}
        SELECT
          ${owner.key} AS ownerKey,
          ${part.key} AS partKey,
          ${part.name} AS name,
          COALESCE(SUM(${quantity}), 0) / 1000 AS totalVolumeTon
        FROM ${sourceToken}
        INNER JOIN top_owner ON CAST(top_owner.topKey AS BINARY) = CAST(${owner.key} AS BINARY)
        WHERE ${owner.rankFilter}
        GROUP BY ${owner.key}, ${part.key}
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
}
