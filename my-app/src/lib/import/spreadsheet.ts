import { read, utils } from "xlsx";

const pad = (value: number) => value.toString().padStart(2, "0");

export class ImportSpreadsheet {
  /**
   * SheetJS gives date cells as local-time Dates (UTC would shift Thai dates
   * back a day). A time-only cell (a day-zero date) becomes `HH:MM:SS`, a
   * date `YYYY-MM-DD`, and a date with a time `YYYY-MM-DD HH:MM:SS`.
   */
  static formatCellDate(cell: Date) {
    // Excel stores times as fractions of a day; round off the float error.
    const value = new Date(Math.round(cell.getTime() / 1000) * 1000);
    const time = `${pad(value.getHours())}:${pad(value.getMinutes())}:${pad(value.getSeconds())}`;

    if (value.getFullYear() < 1900) return time;
    const date = `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}`;

    return time === "00:00:00" ? date : `${date} ${time}`;
  }

  static parse(bytes: Uint8Array): string[][] {
    const workbook = read(bytes, {
      type: "array",
      cellDates: true,
      dense: true,
    });
    const firstSheet = workbook.Sheets[workbook.SheetNames[0]];

    if (!firstSheet) throw new Error("ไฟล์ Excel ไม่มีแผ่นงาน");

    const rows = utils.sheet_to_json<unknown[]>(firstSheet, {
      header: 1,
      defval: "",
      raw: true,
      blankrows: false,
    });

    return rows.map((row) =>
      row.map((value) => {
        if (value instanceof Date) {
          if (Number.isNaN(value.getTime()))
            throw new Error("วันที่ในไฟล์ Excel ไม่ถูกต้อง");

          return ImportSpreadsheet.formatCellDate(value);
        }

        return String(value ?? "");
      }),
    );
  }
}
