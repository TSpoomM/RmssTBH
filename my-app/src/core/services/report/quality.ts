import type { RowDataPacket } from "mysql2";
import type { QualityReport, QualityRow } from "@/src/core/models/report";

import { DocumentQueryService } from "@/src/core/services/dashboard/documentQuery";
import {
  qualityTests,
  testSummaryColumn,
} from "@/src/core/services/dashboard/labTests";
import {
  provinceExpression,
  regionExpression,
  sourceToken,
  totalTonsExpression,
  vendorKeyExpression,
  vendorNameExpression,
} from "@/src/core/services/dashboard/sql";
import { toNumber } from "@/src/lib/formatters";
import { areaNameKey } from "@/src/core/domain/areas/names";

type Row = RowDataPacket & {
  groupKey: string | null;
  label: string | null;
  region: string | null;
  tons: number | string | null;
} & Record<string, number | string | null>;

// Each test over the tested lines, weighted by their quantity.
const averages = qualityTests
  .map(
    ({ key }) =>
      `SUM(${testSummaryColumn(key, "sum")}) / NULLIF(SUM(${testSummaryColumn(key, "qty")}), 0) AS test_${key}`,
  )
  .join(",\n  ");

const toRow = (row: Row): QualityRow => ({
  key: row.groupKey,
  label: row.label,
  region: row.region,
  tons: toNumber(row.tons),
  averages: Object.fromEntries(
    qualityTests.map(({ key }) => {
      const value = row[`test_${key}`];

      return [key, value === null ? null : toNumber(value)];
    }),
  ),
});

/** Lab test averages by area and supplier; every filter applies. */
export class QualityReportService extends DocumentQueryService {
  private async group(key: string, label = "NULL", region = "NULL") {
    const [rows] = await this.query<Row[]>(`
      SELECT ${key} AS groupKey, ${label} AS label, ${region} AS region,
        ${totalTonsExpression} AS tons,
        ${averages}
      FROM ${sourceToken}
      GROUP BY groupKey
      ORDER BY tons DESC
    `);

    return rows.map(toRow);
  }

  async getQuality(): Promise<QualityReport> {
    // The document summary has no Thai names; they come from the line summary.
    const [[total], regions, provinces, vendors, areaNames] = await Promise.all(
      [
        this.group("NULL"),
        this.group(regionExpression),
        this.group(provinceExpression, "NULL", `MIN(${regionExpression})`),
        this.group(vendorKeyExpression, vendorNameExpression),
        this.getAreaNames(),
      ],
    );

    return {
      tests: qualityTests.map(({ key, name }) => ({ key, name })),
      total: total ?? { key: null, label: null, tons: 0, averages: {} },
      regions,
      provinces: provinces.map((row) => ({
        ...row,
        label: row.key
          ? (areaNames.provinces[areaNameKey(row.key)] ?? null)
          : null,
      })),
      vendors,
    };
  }
}
