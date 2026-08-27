import type { RowDataPacket } from "mysql2";
import { DashboardStatModel } from "@/src/core/models/dashboard/dashboard-stat.model";
import { dbPool } from "@/src/lib/db";
import { decimalFormatter, integerFormatter, toNumber } from "@/src/lib/formatters";

type MaterialSummaryRow = RowDataPacket & {
  totalVolumeTon: number | string | null;
  vendorCount: number | string | null;
  provinceCount: number | string | null;
  factoryCount: number | string | null;
};

export class MaterialSummaryService {
  async getSummaryStats() {
    const [rows] = await dbPool.query<MaterialSummaryRow[]>(`
      SELECT
        COALESCE(SUM(\`Qty in Un. of Entry\`), 0) / 1000 AS totalVolumeTon,
        COUNT(DISTINCT NULLIF(TRIM(\`Vendor\`), '')) AS vendorCount,
        COUNT(DISTINCT NULLIF(TRIM(\`Province Name\`), '')) AS provinceCount,
        COUNT(DISTINCT NULLIF(TRIM(\`Storage Location\`), '')) AS factoryCount
      FROM \`tb_materials\`
    `);

    const summary = rows[0];

    return [
      new DashboardStatModel({
        id: "total-volume",
        value: decimalFormatter.format(toNumber(summary?.totalVolumeTon)),
        unit: "ตัน",
        label: "ปริมาณตัน",
        description: "รวมจาก Qty in Un. of Entry และแปลง kg เป็น ton",
        tone: "accent",
      }),
      new DashboardStatModel({
        id: "vendor-count",
        value: integerFormatter.format(toNumber(summary?.vendorCount)),
        unit: "ราย",
        label: "ผู้ขาย",
        description: "นับจำนวน Vendor แบบไม่ซ้ำ",
        tone: "success",
      }),
      new DashboardStatModel({
        id: "province-count",
        value: integerFormatter.format(toNumber(summary?.provinceCount)),
        unit: "จังหวัด",
        label: "จังหวัด",
        description: "นับจำนวน Province Name แบบไม่ซ้ำ",
        tone: "warning",
      }),
      new DashboardStatModel({
        id: "factory-count",
        value: integerFormatter.format(toNumber(summary?.factoryCount)),
        unit: "โรงงาน",
        label: "โรงงาน",
        description: "นับจำนวน Storage Location แบบไม่ซ้ำ",
        tone: "danger",
      }),
    ];
  }
}
