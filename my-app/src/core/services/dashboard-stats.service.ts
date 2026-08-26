import type { RowDataPacket } from "mysql2/promise";
import { DashboardStatModel } from "../models/dashboard-stat.model";
import { dbService } from "./db.service";

interface SummaryRow extends RowDataPacket {
  total_qty_kg: number | null;
  vendor_count: number;
  province_count: number;
  factory_count: number;
}

const SUMMARY_QUERY = `
  SELECT
    COALESCE(SUM(\`Qty in Un. of Entry\`), 0) AS total_qty_kg,
    COUNT(DISTINCT \`Vendor\`) AS vendor_count,
    COUNT(DISTINCT \`Province Name\`) AS province_count,
    COUNT(DISTINCT \`Storage Location\`) AS factory_count
  FROM \`tb_materials\`
`;

export class DashboardStatsService {
  async getSummaryStats(): Promise<DashboardStatModel[]> {
    const rows = await dbService.query<SummaryRow[]>(SUMMARY_QUERY);
    const row = rows[0];
    const totalTons = Math.round((row?.total_qty_kg ?? 0) / 1000);

    return [
      new DashboardStatModel({
        id: "total-volume",
        value: totalTons.toLocaleString("en-US"),
        unit: "ตัน",
        label: "ปริมาณรับซื้อรวม",
        description: "รวมทุกโรงงานและทุกฤดูกาล",
      }),
      new DashboardStatModel({
        id: "vendor-count",
        value: (row?.vendor_count ?? 0).toLocaleString("en-US"),
        unit: "ราย",
        label: "ผู้ขาย (Vendors)",
        description: "ผู้ขายที่ยังดำเนินการอยู่",
      }),
      new DashboardStatModel({
        id: "province-count",
        value: (row?.province_count ?? 0).toLocaleString("en-US"),
        unit: "จังหวัด",
        label: "แหล่งที่มาวัตถุดิบ",
        description: "ครอบคลุมพื้นที่ทั่วประเทศ",
      }),
      new DashboardStatModel({
        id: "factory-count",
        value: (row?.factory_count ?? 0).toLocaleString("en-US"),
        unit: "โรงงาน",
        label: "พื้นที่ดำเนินงาน",
        description: "โรงงานที่เปิดดำเนินการ",
      }),
    ];
  }
}

export const dashboardStatsService = new DashboardStatsService();
