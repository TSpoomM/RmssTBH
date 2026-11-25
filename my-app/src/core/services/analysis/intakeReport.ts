import type { RowDataPacket } from "mysql2";
import type { DashboardFilter } from "@/src/core/models/filter";
import type { IntakeReport } from "@/src/core/models/report";

import { MaterialQueryService } from "@/src/core/services/dashboard/materialQuery";
import {
  documentDateColumnName,
  materialExpression,
  sourceToken,
  totalTonsExpression,
} from "@/src/core/services/dashboard/sql";
import { buildIntakeReport } from "@/src/core/domain/analysis/intake";
import { toNumber } from "@/src/lib/formatters";

type MonthRow = RowDataPacket & {
  year: number;
  month: number;
  materialDescription: string;
  tons: number | string | null;
};

type DayRow = RowDataPacket & { day: string; tons: number | string | null };

const date = `\`${documentDateColumnName}\``;

/**
 * The reports that compare years: they use every year in the data, so the
 * filter's date range is left out and only the other filters apply.
 */
export class IntakeReportService extends MaterialQueryService {
  constructor(filter: DashboardFilter = {}) {
    super({ ...filter, fromDate: undefined, toDate: undefined });
  }

  async getIntake(): Promise<IntakeReport> {
    const [[months], [days]] = await Promise.all([
      this.query<MonthRow[]>(`
        SELECT YEAR(${date}) AS year, MONTH(${date}) AS month,
          ${materialExpression} AS materialDescription,
          ${totalTonsExpression} AS tons
        FROM ${sourceToken}
        WHERE ${date} IS NOT NULL
        GROUP BY year, month, materialDescription
      `),
      this.query<DayRow[]>(`
        SELECT DATE_FORMAT(${date}, '%Y-%m-%d') AS day,
          ${totalTonsExpression} AS tons
        FROM ${sourceToken}
        WHERE ${date} IS NOT NULL
        GROUP BY day
      `),
    ]);

    return buildIntakeReport(
      months.map((row) => ({
        year: Number(row.year),
        month: Number(row.month),
        materialDescription: row.materialDescription,
        tons: toNumber(row.tons),
      })),
      days.map((row) => ({ day: row.day, tons: toNumber(row.tons) })),
    );
  }
}
