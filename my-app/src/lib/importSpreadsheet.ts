import { read, utils } from "xlsx";

export class ImportSpreadsheet {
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

          return value.toISOString().slice(0, 10);
        }

        return String(value ?? "");
      }),
    );
  }
}
