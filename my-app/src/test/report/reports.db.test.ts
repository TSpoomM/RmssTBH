import type { RowDataPacket } from "mysql2";
import type { Pool } from "mysql2/promise";
import type { IntakeReportService as IntakeReportServiceType } from "../../core/services/analysis/intakeReport";
import type { SourcingReportService as SourcingReportServiceType } from "../../core/services/analysis/sourcingReport";
import type { LineExportService as LineExportServiceType } from "../../core/services/export/lines";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

// The Excel reports read the summaries; their totals must match the purchase
// lines (merged 193 batches left out). Needs the live database; skipped where
// DB_HOST isn't set.
const hasDb = Boolean(process.env.DB_HOST);

const purchaseLines = `
  FROM tb_materials
  WHERE COALESCE(NULLIF(TRIM(\`Batch\`), ''), '') NOT LIKE '193%'
`;

describe.skipIf(!hasDb)(
  "Excel reports — totals match the purchase lines",
  () => {
    let dbPool: Pool;
    let intake: IntakeReportServiceType;
    let sourcing: SourcingReportServiceType;
    let lines: typeof LineExportServiceType;

    beforeAll(async () => {
      const [intakeModule, sourcingModule, linesModule, dbModule] =
        await Promise.all([
          import("../../core/services/analysis/intakeReport"),
          import("../../core/services/analysis/sourcingReport"),
          import("../../core/services/export/lines"),
          import("@/src/lib/db"),
        ]);

      // A date range, which the year-comparing reports must leave out.
      intake = new intakeModule.IntakeReportService({ fromDate: "2026-01-01" });
      sourcing = new sourcingModule.SourcingReportService();
      lines = linesModule.LineExportService;
      dbPool = dbModule.dbPool;
    });

    afterAll(() => dbPool.end());

    it("RM Intake has every year's tons, whatever the date filter", async () => {
      const [rows] = await dbPool.query<
        (RowDataPacket & { year: number; tons: number })[]
      >(
        `SELECT YEAR(\`Document Date\`) AS year, SUM(\`Qty in Un. of Entry\`) / 1000 AS tons
       ${purchaseLines} AND \`Document Date\` IS NOT NULL
       GROUP BY year ORDER BY year`,
      );
      const report = await intake.getIntake();

      expect(report.history.map((year) => year.year)).toEqual(
        rows.map((row) => Number(row.year)),
      );
      report.history.forEach((year, index) =>
        expect(year.total).toBeCloseTo(Number(rows[index].tons), 3),
      );
      // The rubber types add up to the current year.
      const typeTotal = report.types.reduce(
        (total, type) => total + (type.total ?? 0),
        0,
      );

      expect(typeTotal).toBeCloseTo(report.history.at(-1)!.total!, 3);
      // So do the weeks.
      expect(
        report.weeks.reduce((total, week) => total + week.tons, 0),
      ).toBeCloseTo(report.history.at(-1)!.total!, 3);
    });

    it("Sourcing & DRC regions, suppliers and provinces each add up to the total", async () => {
      const [[row]] = await dbPool.query<(RowDataPacket & { tons: number })[]>(
        `SELECT SUM(\`Qty in Un. of Entry\`) / 1000 AS tons ${purchaseLines}`,
      );
      const report = await sourcing.getSourcing();
      const sum = (items: { tons: number }[]) =>
        items.reduce((total, item) => total + item.tons, 0);

      expect(report.total.tons).toBeCloseTo(Number(row.tons), 3);
      expect(sum(report.regions)).toBeCloseTo(report.total.tons, 3);
      expect(sum(report.vendors)).toBeCloseTo(report.total.tons, 3);
      expect(sum(report.provinces)).toBeCloseTo(report.total.tons, 3);
      expect(report.total.drc).toBeGreaterThan(0.3);
      expect(report.total.drc).toBeLessThan(1);
    });

    it("the raw data export lists the filtered lines", async () => {
      const filter = { fromDate: "2026-03-01", toDate: "2026-03-07" };
      const [[row]] = await dbPool.query<(RowDataPacket & { count: number })[]>(
        `SELECT COUNT(*) AS count ${purchaseLines}
         AND \`Document Date\` BETWEEN ? AND ?`,
        [filter.fromDate, filter.toDate],
      );
      let count = 0;

      for await (const line of new lines(filter).lines()) {
        expect(String(line["Document Date"]) >= filter.fromDate).toBe(true);
        count += 1;
      }
      expect(count).toBe(Number(row.count));
    });
  },
);
