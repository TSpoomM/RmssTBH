import type { RowDataPacket } from "mysql2";
import type { DashboardFilter } from "@/src/core/models/filter";
import type { BranchReport, IntakeReport } from "@/src/core/models/report";

import { MaterialQueryService } from "@/src/core/services/dashboard/materialQuery";
import {
  documentDateColumnName,
  factoryCodeExpression,
  factoryLabelExpression,
  materialExpression,
  sourceToken,
  totalTonsExpression,
} from "@/src/core/services/dashboard/sql";
import { buildIntakeReport } from "@/src/core/domain/reports/intake";
import { toNumber } from "@/src/lib/formatters";

type MonthRow = RowDataPacket & {
  year: number;
  month: number;
  materialDescription: string;
  tons: number | string | null;
};

type DayRow = RowDataPacket & { day: string; tons: number | string | null };

type BranchRow = RowDataPacket & {
  factoryCode: string;
  factory: string | null;
  year: number;
  month: number;
  tons: number | string | null;
};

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

  async getBranches(): Promise<BranchReport> {
    const [rows] = await this.query<BranchRow[]>(`
      SELECT ${factoryCodeExpression} AS factoryCode,
        ${factoryLabelExpression} AS factory,
        YEAR(${date}) AS year, MONTH(${date}) AS month,
        ${totalTonsExpression} AS tons
      FROM ${sourceToken}
      WHERE ${date} IS NOT NULL AND ${factoryCodeExpression} IS NOT NULL
      GROUP BY factoryCode, year, month
    `);
    const years = [...new Set(rows.map((row) => Number(row.year)))].sort(
      (a, b) => a - b,
    );
    const names = new Map<string, string>();
    const values = new Map<string, (number | null)[]>();

    rows.forEach((row) => {
      const key = `${row.factoryCode}|${row.year}`;
      const months = values.get(key) ?? Array(12).fill(null);

      months[Number(row.month) - 1] = toNumber(row.tons);
      values.set(key, months);
      names.set(row.factoryCode, row.factory ?? row.factoryCode);
    });
    const branches = [...names.entries()]
      .map(([factoryCode, factory]) => ({ factoryCode, factory }))
      .sort((a, b) => a.factoryCode.localeCompare(b.factoryCode));

    return {
      years,
      branches,
      rows: branches.flatMap((branch) =>
        years.map((year) => {
          const months =
            values.get(`${branch.factoryCode}|${year}`) ?? Array(12).fill(null);

          return {
            ...branch,
            year,
            months,
            total: months.some((value) => value !== null)
              ? months.reduce<number>((total, value) => total + (value ?? 0), 0)
              : null,
          };
        }),
      ),
    };
  }
}
