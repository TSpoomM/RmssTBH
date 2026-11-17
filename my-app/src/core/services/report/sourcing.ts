import type { RowDataPacket } from "mysql2";
import type {
  DrcMonthCell,
  DrcReport,
  SourcingReport,
  VolumeDrc,
} from "@/src/core/models/report";

import { MaterialQueryService } from "@/src/core/services/dashboard/materialQuery";
import {
  drcQuantityColumnName,
  drcWeightColumnName,
  factoryCodeExpression,
  factoryLabelExpression,
  monthExpression,
  provinceExpression,
  provinceLocalExpression,
  regionExpression,
  sourceToken,
  totalTonsExpression,
  vendorKeyExpression,
  vendorNameExpression,
} from "@/src/core/services/dashboard/sql";
import { toNumber } from "@/src/lib/formatters";

type VolumeDrcRow = RowDataPacket & {
  tons: number | string | null;
  drc: number | string | null;
};

type GroupRow = VolumeDrcRow & {
  groupKey: string | null;
  label: string | null;
  extra: string | null;
};

type MonthRow = GroupRow & { month: string };

// The summary's %DRC lines, weighted by their quantity (in percent).
const drcPercent = `SUM(\`${drcWeightColumnName}\`) / NULLIF(SUM(\`${drcQuantityColumnName}\`), 0)`;
const measures = `${totalTonsExpression} AS tons, ${drcPercent} AS drc`;

const volumeDrc = (row: VolumeDrcRow): VolumeDrc => ({
  tons: toNumber(row.tons),
  drc: row.drc === null ? null : toNumber(row.drc) / 100,
});

/** Sourcing & DRC, and %DRC by month; every filter applies. */
export class SourcingReportService extends MaterialQueryService {
  private async group(key: string, label: string, extra = "NULL") {
    const [rows] = await this.query<GroupRow[]>(`
      SELECT ${key} AS groupKey, ${label} AS label, ${extra} AS extra, ${measures}
      FROM ${sourceToken}
      GROUP BY groupKey
      ORDER BY tons DESC
    `);

    return rows;
  }

  async getSourcing(): Promise<SourcingReport> {
    const [[[total]], regions, vendors, provinces] = await Promise.all([
      this.query<VolumeDrcRow[]>(`SELECT ${measures} FROM ${sourceToken}`),
      this.group(regionExpression, "NULL"),
      this.group(vendorKeyExpression, vendorNameExpression),
      this.group(
        provinceExpression,
        `MIN(${provinceLocalExpression})`,
        `MIN(${regionExpression})`,
      ),
    ]);

    return {
      total: volumeDrc(total),
      regions: regions.map((row) => ({
        region: row.groupKey,
        ...volumeDrc(row),
      })),
      vendors: vendors.map((row) => ({
        vendorKey: row.groupKey,
        vendor: row.label,
        ...volumeDrc(row),
      })),
      provinces: provinces.map((row) => ({
        province: row.groupKey,
        provinceLocal: row.label,
        region: row.extra,
        ...volumeDrc(row),
      })),
    };
  }

  private async monthly(key: string, label: string): Promise<DrcMonthCell[]> {
    const [rows] = await this.query<MonthRow[]>(`
      SELECT ${monthExpression} AS month, ${key} AS groupKey,
        ${label} AS label, ${measures}
      FROM ${sourceToken}
      GROUP BY month, groupKey
      HAVING month IS NOT NULL
      ORDER BY month
    `);

    return rows.map((row) => ({
      month: row.month,
      key: row.groupKey,
      label: row.label,
      ...volumeDrc(row),
    }));
  }

  async getMonthlyDrc(): Promise<DrcReport> {
    const [total, branches, regions] = await Promise.all([
      this.monthly("NULL", "NULL"),
      this.monthly(factoryCodeExpression, factoryLabelExpression),
      this.monthly(regionExpression, "NULL"),
    ]);

    return {
      months: total.map((row) => row.month),
      total,
      branches,
      regions,
    };
  }
}
