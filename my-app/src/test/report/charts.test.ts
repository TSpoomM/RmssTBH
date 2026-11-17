import JSZip from "jszip";
import { describe, expect, it } from "vitest";

import { addCharts, columnLetter } from "@/src/lib/export/charts";
import {
  addDataBars,
  addSheet,
  columnRange,
  createWorkbook,
  rowRange,
} from "@/src/lib/export/workbook";

const build = async () => {
  const workbook = createWorkbook();
  const plain = addSheet(workbook, "Plain", [10, 10, 10]);
  const barred = addSheet(workbook, "It's barred", [10, 10]);

  plain.addRow(["", "Jan", "Feb"]);
  plain.addRow(["2025", 10, 20]);
  barred.addRow(["A", 5]);
  barred.addRow(["B", 7]);
  // Data bars write an <extLst> inside the rule, which must not take the drawing.
  addDataBars(barred, 2, 1, 2);
  const xlsx = await addCharts(await workbook.xlsx.writeBuffer(), [
    {
      title: "Plain chart",
      type: "column",
      series: [
        {
          name: "2025",
          categories: rowRange(plain, 1, 2, 3),
          values: rowRange(plain, 2, 2, 3),
          color: "70AD47",
        },
      ],
      anchor: { col: 0, row: 4, width: 6, height: 10 },
    },
    {
      title: "Barred chart",
      type: "bar",
      series: [
        {
          name: "Tons",
          categories: columnRange(barred, 1, 1, 2),
          values: columnRange(barred, 2, 1, 2),
          color: "70AD47",
        },
      ],
      anchor: { col: 3, row: 0, width: 6, height: 10 },
    },
  ]);

  return JSZip.loadAsync(xlsx);
};

describe("Excel charts", () => {
  it("names columns as Excel does", () => {
    expect([1, 26, 27, 52, 703].map(columnLetter)).toEqual([
      "A",
      "Z",
      "AA",
      "AZ",
      "AAA",
    ]);
  });

  it("adds each chart with its drawing, relationships and content types", async () => {
    const zip = await build();
    const types = await zip.file("[Content_Types].xml")!.async("string");

    expect(zip.file("xl/charts/chart1.xml")).not.toBeNull();
    expect(zip.file("xl/charts/chart2.xml")).not.toBeNull();
    expect(types).toContain('PartName="/xl/charts/chart2.xml"');
    expect(types).toContain('PartName="/xl/drawings/drawing2.xml"');
    expect(
      await zip.file("xl/worksheets/_rels/sheet2.xml.rels")!.async("string"),
    ).toContain('Target="../drawings/drawing2.xml"');
  });

  it("puts the drawing after the conditional formats, before the sheet's own extLst", async () => {
    const sheet = await (await build())
      .file("xl/worksheets/sheet2.xml")!
      .async("string");
    const drawing = sheet.indexOf("<drawing ");

    expect(drawing).toBeGreaterThan(
      sheet.lastIndexOf("</conditionalFormatting>"),
    );
    expect(drawing).toBeLessThan(sheet.lastIndexOf("<extLst"));
  });

  it("refers to the cells, quoting the sheet name, and caches their values", async () => {
    const zip = await build();
    const plain = await zip.file("xl/charts/chart1.xml")!.async("string");
    const barred = await zip.file("xl/charts/chart2.xml")!.async("string");

    expect(plain).toContain("<c:f>&apos;Plain&apos;!$B$2:$C$2</c:f>");
    expect(plain).toContain('<c:pt idx="1"><c:v>20</c:v></c:pt>');
    expect(plain).toContain("<c:v>Feb</c:v>");
    expect(barred).toContain("&apos;It&apos;&apos;s barred&apos;!$B$1:$B$2");
    expect(barred).toContain('<c:barDir val="bar"/>');
  });
});
