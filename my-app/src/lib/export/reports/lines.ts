import type { LineExportRow } from "@/src/core/services/report/lines";
import type { ReportContext } from "./context";

import { PassThrough } from "node:stream";

import ExcelJS from "exceljs";

import { excelDate } from "./context";

import { lineExportColumns } from "@/src/core/services/report/lines";
import { colors, formats } from "@/src/lib/export/workbook";
import {
  rawMaterialGroupOf,
  rubberTypeOf,
} from "@/src/core/domain/materialGroups";
import { thaiRegionLabel } from "@/src/core/domain/areas/regions";

const dateColumns = new Set(["Document Date", "Posting Date", "Entry Date"]);
const numberFormats: Record<string, string> = {
  "Qty in Un. of Entry": formats.kg,
  "Gross weight": formats.kg,
};

/**
 * Streams the filtered purchase lines as a one-sheet workbook, a row at a
 * time, so a full export never holds every line in memory. Returns the
 * stream to send; it errors if reading the lines fails.
 */
export const streamLinesWorkbook = (
  lines: AsyncIterable<LineExportRow>,
  { language, text }: ReportContext,
) => {
  const t = text.lines;
  const output = new PassThrough();
  const workbook = new ExcelJS.stream.xlsx.WorkbookWriter({
    stream: output,
    useStyles: true,
    useSharedStrings: false,
  });
  const sheet = workbook.addWorksheet(t.sheet, {
    views: [{ state: "frozen", ySplit: 1 }],
  });
  const extraHeaders = [
    t.rubberType,
    t.group,
    t.lineDrc,
    t.province,
    t.provinceLocal,
    t.district,
    t.districtLocal,
    t.subdistrict,
    t.subdistrictLocal,
    t.region,
    t.cancelled,
  ];

  sheet.columns = [
    ...lineExportColumns.map((name) => ({
      header: name,
      width: dateColumns.has(name)
        ? 12
        : Math.min(Math.max(name.length + 2, 10), 32),
      style: dateColumns.has(name)
        ? { numFmt: formats.date }
        : numberFormats[name]
          ? { numFmt: numberFormats[name] }
          : {},
    })),
    ...extraHeaders.map((header) => ({
      header,
      width: Math.max(header.length + 2, 12),
      style: header === t.lineDrc ? { numFmt: "0.00" } : {},
    })),
  ];
  const header = sheet.getRow(1);

  header.font = { bold: true, color: { argb: `FF${colors.headerText}` } };
  header.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: `FF${colors.header}` },
  };
  header.commit();

  void (async () => {
    try {
      for await (const line of lines) {
        // The download was cancelled; stop reading the lines.
        if (output.destroyed) return;
        const material = String(line["Material Description"] ?? "");

        sheet
          .addRow([
            ...lineExportColumns.map((name) => {
              const value = line[name];

              if (value === null || value === undefined || value === "")
                return null;
              if (dateColumns.has(name)) return excelDate(String(value));

              return value as ExcelJS.CellValue;
            }),
            text.intake.typeNames[rubberTypeOf(material)],
            t.groupNames[rawMaterialGroupOf(material)],
            line.lineDrc === null ? null : Number(line.lineDrc),
            line.province,
            line.provinceLocal,
            line.district,
            line.districtLocal,
            line.subdistrict,
            line.subdistrictLocal,
            line.region ? thaiRegionLabel(line.region, language) : null,
            line.cancelled ? t.yes : null,
          ])
          .commit();
      }
      sheet.commit();
      await workbook.commit();
    } catch (error) {
      output.destroy(error as Error);
    }
  })();

  return output;
};
