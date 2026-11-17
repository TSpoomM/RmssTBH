import type { Worksheet } from "exceljs";

import JSZip from "jszip";

/**
 * Native Excel charts for an exceljs workbook, which cannot write charts
 * itself. Each chart is DrawingML that reads its data from cells, so it stays
 * a real chart the reader can restyle, and keeps a cached copy of the values
 * for viewers that do not recalculate. `addCharts` adds the chart, drawing and
 * relationship parts to the finished .xlsx.
 */

/** A one-row or one-column block of cells (1-based, inclusive). */
export type CellRange = {
  sheet: Worksheet;
  top: number;
  left: number;
  bottom: number;
  right: number;
};

export type ChartSeries = {
  name: string;
  categories: CellRange;
  values: CellRange;
  /** RRGGBB. */
  color: string;
  kind?: "bar" | "line";
  /** Plotted against the right-hand axis. */
  secondary?: boolean;
  dashed?: boolean;
};

export type ChartSpec = {
  title: string;
  type: "column" | "bar" | "pie";
  series: ChartSeries[];
  /** Columns or bars stacked instead of side by side. */
  stacked?: boolean;
  /** Format of date categories, shown one per category (not as a timeline). */
  categoryFormat?: string;
  /** Number formats of the left and right axes. */
  axisFormat?: string;
  secondaryAxisFormat?: string;
  /** Pie slice colours, by category. */
  sliceColors?: string[];
  /** Top-left cell (0-based column and row) and size in cells. */
  anchor: { col: number; row: number; width: number; height: number };
};

const escapeXml = (text: string) =>
  text.replace(
    /[&<>"']/g,
    (character) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&apos;",
      })[character]!,
  );

export const columnLetter = (column: number) => {
  let letters = "";

  for (let rest = column; rest > 0; rest = Math.floor((rest - 1) / 26))
    letters = String.fromCharCode(65 + ((rest - 1) % 26)) + letters;

  return letters;
};

const formula = ({ sheet, top, left, bottom, right }: CellRange) =>
  `'${sheet.name.replaceAll("'", "''")}'!$${columnLetter(left)}$${top}:$${columnLetter(right)}$${bottom}`;

// The cells of a range in order; formula and rich text cells give their value.
const cellValues = (range: CellRange) => {
  const values: unknown[] = [];

  for (let row = range.top; row <= range.bottom; row++)
    for (let col = range.left; col <= range.right; col++) {
      const value = range.sheet.getCell(row, col).value;

      values.push(
        value instanceof Date
          ? value.toISOString().slice(0, 10)
          : value && typeof value === "object" && "result" in value
            ? value.result
            : value && typeof value === "object" && "richText" in value
              ? value.richText.map((part) => part.text).join("")
              : value,
      );
    }

  return values;
};

const stringCache = (range: CellRange) => {
  const values = cellValues(range);

  return `<c:strRef><c:f>${escapeXml(formula(range))}</c:f><c:strCache><c:ptCount val="${values.length}"/>${values
    .map((value, index) =>
      value === null || value === undefined
        ? ""
        : `<c:pt idx="${index}"><c:v>${escapeXml(String(value))}</c:v></c:pt>`,
    )
    .join("")}</c:strCache></c:strRef>`;
};

const numberCache = (range: CellRange) => {
  const values = cellValues(range);

  return `<c:numRef><c:f>${escapeXml(formula(range))}</c:f><c:numCache><c:formatCode>General</c:formatCode><c:ptCount val="${values.length}"/>${values
    .map((value, index) =>
      typeof value === "number" && Number.isFinite(value)
        ? `<c:pt idx="${index}"><c:v>${value}</c:v></c:pt>`
        : "",
    )
    .join("")}</c:numCache></c:numRef>`;
};

const solidFill = (color: string) =>
  `<a:solidFill><a:srgbClr val="${color}"/></a:solidFill>`;

const textProps = (size: number, bold = false) =>
  `<c:txPr><a:bodyPr/><a:lstStyle/><a:p><a:pPr><a:defRPr sz="${size}" b="${bold ? 1 : 0}">${solidFill("404040")}</a:defRPr></a:pPr><a:endParaRPr lang="en-US"/></a:p></c:txPr>`;

const seriesHeader = (series: ChartSeries, index: number) =>
  `<c:idx val="${index}"/><c:order val="${index}"/><c:tx><c:v>${escapeXml(series.name)}</c:v></c:tx>`;

const seriesData = (series: ChartSeries) =>
  `<c:cat>${stringCache(series.categories)}</c:cat><c:val>${numberCache(series.values)}</c:val>`;

const barSeries = (series: ChartSeries, index: number) =>
  `<c:ser>${seriesHeader(series, index)}<c:spPr>${solidFill(series.color)}</c:spPr><c:invertIfNegative val="0"/>${seriesData(series)}</c:ser>`;

const lineSeries = (series: ChartSeries, index: number) =>
  `<c:ser>${seriesHeader(series, index)}<c:spPr><a:ln w="28575" cap="rnd">${solidFill(series.color)}${series.dashed ? '<a:prstDash val="sysDot"/>' : ""}<a:round/></a:ln></c:spPr><c:marker><c:symbol val="circle"/><c:size val="5"/><c:spPr>${solidFill(series.color)}<a:ln>${solidFill(series.color)}</a:ln></c:spPr></c:marker>${seriesData(series)}<c:smooth val="0"/></c:ser>`;

type Axes = { category: number; value: number };

const categoryAxis = (
  axes: Axes,
  position: "b" | "l",
  options: { hidden?: boolean; reversed?: boolean; format?: string } = {},
) =>
  `<c:catAx><c:axId val="${axes.category}"/><c:scaling><c:orientation val="${options.reversed ? "maxMin" : "minMax"}"/></c:scaling><c:delete val="${options.hidden ? 1 : 0}"/><c:axPos val="${position}"/><c:numFmt formatCode="${escapeXml(options.format ?? "General")}" sourceLinked="0"/><c:majorTickMark val="none"/><c:minorTickMark val="none"/><c:tickLblPos val="nextTo"/><c:spPr><a:ln w="9525">${solidFill("BFBFBF")}</a:ln></c:spPr>${textProps(900)}<c:crossAx val="${axes.value}"/><c:crosses val="autoZero"/><c:auto val="${options.format ? 0 : 1}"/><c:lblAlgn val="ctr"/><c:lblOffset val="100"/><c:noMultiLvlLbl val="0"/></c:catAx>`;

const valueAxis = (
  axes: Axes,
  position: "l" | "r" | "b",
  format: string,
  options: { gridlines?: boolean; crossesMax?: boolean } = {},
) =>
  `<c:valAx><c:axId val="${axes.value}"/><c:scaling><c:orientation val="minMax"/></c:scaling><c:delete val="0"/><c:axPos val="${position}"/>${options.gridlines ? `<c:majorGridlines><c:spPr><a:ln w="6350">${solidFill("E5E5E5")}</a:ln></c:spPr></c:majorGridlines>` : ""}<c:numFmt formatCode="${escapeXml(format)}" sourceLinked="0"/><c:majorTickMark val="none"/><c:minorTickMark val="none"/><c:tickLblPos val="nextTo"/><c:spPr><a:ln><a:noFill/></a:ln></c:spPr>${textProps(900)}<c:crossAx val="${axes.category}"/><c:crosses val="${options.crossesMax ? "max" : "autoZero"}"/><c:crossBetween val="between"/></c:valAx>`;

const axisIds = (axes: Axes) =>
  `<c:axId val="${axes.category}"/><c:axId val="${axes.value}"/>`;

const plotArea = (spec: ChartSpec) => {
  if (spec.type === "pie") {
    const [series] = spec.series;
    const slices = (spec.sliceColors ?? [])
      .map(
        (color, index) =>
          `<c:dPt><c:idx val="${index}"/><c:bubble3D val="0"/><c:spPr>${solidFill(color)}<a:ln w="12700">${solidFill("FFFFFF")}</a:ln></c:spPr></c:dPt>`,
      )
      .join("");

    return `<c:pieChart><c:varyColors val="1"/><c:ser>${seriesHeader(series, 0)}${slices}<c:dLbls><c:numFmt formatCode="0%" sourceLinked="0"/><c:spPr><a:noFill/><a:ln><a:noFill/></a:ln></c:spPr>${textProps(900)}<c:dLblPos val="bestFit"/><c:showLegendKey val="0"/><c:showVal val="0"/><c:showCatName val="1"/><c:showSerName val="0"/><c:showPercent val="1"/><c:showBubbleSize val="0"/><c:showLeaderLines val="1"/></c:dLbls>${seriesData(series)}</c:ser><c:firstSliceAng val="0"/></c:pieChart>`;
  }
  const primary: Axes = { category: 101, value: 102 };
  const secondary: Axes = { category: 103, value: 104 };
  const horizontal = spec.type === "bar";
  const format = spec.axisFormat ?? "#,##0";
  const bars = spec.series.filter((series) => series.kind !== "line");
  const lines = spec.series.filter((series) => series.kind === "line");
  const onSecondary = lines.filter((series) => series.secondary);
  const onPrimary = lines.filter((series) => !series.secondary);
  const index = (series: ChartSeries) => spec.series.indexOf(series);
  const parts: string[] = [];

  if (bars.length)
    parts.push(
      `<c:barChart><c:barDir val="${horizontal ? "bar" : "col"}"/><c:grouping val="${spec.stacked ? "stacked" : "clustered"}"/><c:varyColors val="0"/>${bars
        .map((series) => barSeries(series, index(series)))
        .join(
          "",
        )}<c:gapWidth val="${spec.stacked ? 60 : 80}"/>${spec.stacked ? '<c:overlap val="100"/>' : '<c:overlap val="-10"/>'}${axisIds(primary)}</c:barChart>`,
    );
  if (onPrimary.length)
    parts.push(
      `<c:lineChart><c:grouping val="standard"/><c:varyColors val="0"/>${onPrimary
        .map((series) => lineSeries(series, index(series)))
        .join("")}<c:marker val="1"/>${axisIds(primary)}</c:lineChart>`,
    );
  if (onSecondary.length)
    parts.push(
      `<c:lineChart><c:grouping val="standard"/><c:varyColors val="0"/>${onSecondary
        .map((series) => lineSeries(series, index(series)))
        .join("")}<c:marker val="1"/>${axisIds(secondary)}</c:lineChart>`,
    );
  // Horizontal bars list the first category on top, as in the table.
  parts.push(
    categoryAxis(primary, horizontal ? "l" : "b", {
      reversed: horizontal,
      format: spec.categoryFormat,
    }),
    valueAxis(primary, horizontal ? "b" : "l", format, {
      gridlines: true,
      crossesMax: horizontal,
    }),
  );
  if (onSecondary.length)
    parts.push(
      categoryAxis(secondary, "b", { hidden: true }),
      valueAxis(secondary, "r", spec.secondaryAxisFormat ?? "0%", {
        crossesMax: true,
      }),
    );

  return parts.join("");
};

const chartXml = (spec: ChartSpec) =>
  `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<c:chartSpace xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><c:roundedCorners val="0"/><c:chart><c:title><c:tx><c:rich><a:bodyPr/><a:lstStyle/><a:p><a:pPr><a:defRPr sz="1200" b="1"/></a:pPr><a:r><a:rPr lang="en-US" sz="1200" b="1">${solidFill("1F3A2B")}</a:rPr><a:t>${escapeXml(spec.title)}</a:t></a:r></a:p></c:rich></c:tx><c:overlay val="0"/></c:title><c:autoTitleDeleted val="0"/><c:plotArea><c:layout/>${plotArea(spec)}</c:plotArea><c:legend><c:legendPos val="${spec.type === "pie" ? "r" : "b"}"/><c:overlay val="0"/>${textProps(900)}</c:legend><c:plotVisOnly val="1"/><c:dispBlanksAs val="gap"/></c:chart><c:spPr>${solidFill("FFFFFF")}<a:ln w="9525">${solidFill("D9D9D9")}</a:ln></c:spPr></c:chartSpace>`;

const anchorXml = (spec: ChartSpec, index: number) => {
  const { col, row, width, height } = spec.anchor;

  return `<xdr:twoCellAnchor editAs="oneCell"><xdr:from><xdr:col>${col}</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>${row}</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:from><xdr:to><xdr:col>${col + width}</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>${row + height}</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:to><xdr:graphicFrame macro=""><xdr:nvGraphicFramePr><xdr:cNvPr id="${index + 2}" name="Chart ${index + 1}"/><xdr:cNvGraphicFramePr/></xdr:nvGraphicFramePr><xdr:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/></xdr:xfrm><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/chart"><c:chart xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" r:id="rId${index + 1}"/></a:graphicData></a:graphic></xdr:graphicFrame><xdr:clientData/></xdr:twoCellAnchor>`;
};

const relationshipNs =
  "http://schemas.openxmlformats.org/package/2006/relationships";
const relationshipType =
  "http://schemas.openxmlformats.org/officeDocument/2006/relationships";

const relationships = (items: { id: string; type: string; target: string }[]) =>
  `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="${relationshipNs}">${items
    .map(
      (item) =>
        `<Relationship Id="${item.id}" Type="${relationshipType}/${item.type}" Target="${item.target}"/>`,
    )
    .join("")}</Relationships>`;

// Where a <drawing> goes in a worksheet: before the parts the schema puts
// after it, or at the end.
const drawingFollowers = [
  "<legacyDrawing",
  "<legacyDrawingHF",
  "<picture",
  "<oleObjects",
  "<controls",
  "<webPublishItems",
  "<tableParts",
  "<extLst",
  "</worksheet>",
];

/** Adds the charts, by the worksheet they sit on, to an .xlsx from exceljs. */
export const addCharts = async (
  xlsx: ArrayBuffer | Uint8Array,
  specs: ChartSpec[],
) => {
  if (!specs.length) return new Uint8Array(xlsx);
  const zip = await JSZip.loadAsync(xlsx);
  const bySheet = new Map<Worksheet, ChartSpec[]>();

  specs.forEach((spec) => {
    const sheet = spec.series[0].values.sheet;

    bySheet.set(sheet, [...(bySheet.get(sheet) ?? []), spec]);
  });
  const contentTypes: string[] = [];
  let chartNumber = 0;
  let drawingNumber = 0;

  for (const [sheet, charts] of bySheet) {
    const sheetPath = `xl/worksheets/sheet${sheet.id}.xml`;
    const relsPath = `xl/worksheets/_rels/sheet${sheet.id}.xml.rels`;
    const sheetXml = await zip.file(sheetPath)?.async("string");

    if (!sheetXml) throw new Error(`Worksheet part ${sheetPath} not found`);
    drawingNumber += 1;
    const drawingPath = `xl/drawings/drawing${drawingNumber}.xml`;
    const chartTargets = charts.map((spec) => {
      chartNumber += 1;
      zip.file(`xl/charts/chart${chartNumber}.xml`, chartXml(spec));
      contentTypes.push(
        `<Override PartName="/xl/charts/chart${chartNumber}.xml" ContentType="application/vnd.openxmlformats-officedocument.drawingml.chart+xml"/>`,
      );

      return `../charts/chart${chartNumber}.xml`;
    });

    zip.file(
      drawingPath,
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">${charts.map(anchorXml).join("")}</xdr:wsDr>`,
    );
    zip.file(
      `xl/drawings/_rels/drawing${drawingNumber}.xml.rels`,
      relationships(
        chartTargets.map((target, index) => ({
          id: `rId${index + 1}`,
          type: "chart",
          target,
        })),
      ),
    );
    contentTypes.push(
      `<Override PartName="/${drawingPath}" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/>`,
    );

    // Link the drawing from the worksheet.
    const drawingId = "rIdChartDrawing";
    const existingRels = await zip.file(relsPath)?.async("string");
    const drawingRel = `<Relationship Id="${drawingId}" Type="${relationshipType}/drawing" Target="../drawings/drawing${drawingNumber}.xml"/>`;

    zip.file(
      relsPath,
      existingRels
        ? existingRels.replace(
            "</Relationships>",
            `${drawingRel}</Relationships>`,
          )
        : relationships([
            {
              id: drawingId,
              type: "drawing",
              target: `../drawings/drawing${drawingNumber}.xml`,
            },
          ]),
    );
    // Data bar rules carry an <extLst> of their own, so the search starts
    // after the last conditional format.
    const searchFrom = Math.max(
      sheetXml.lastIndexOf("</sheetData>"),
      sheetXml.lastIndexOf("</conditionalFormatting>"),
    );
    const insertAt = Math.min(
      ...drawingFollowers
        .map((tag) => sheetXml.indexOf(tag, searchFrom))
        .filter((position) => position >= 0),
    );
    const withNamespace = sheetXml.includes('xmlns:r="')
      ? sheetXml
      : sheetXml.replace(
          "<worksheet ",
          `<worksheet xmlns:r="${relationshipType}" `,
        );
    const shift = withNamespace.length - sheetXml.length;

    zip.file(
      sheetPath,
      `${withNamespace.slice(0, insertAt + shift)}<drawing r:id="${drawingId}"/>${withNamespace.slice(insertAt + shift)}`,
    );
  }
  const typesXml = await zip.file("[Content_Types].xml")!.async("string");

  zip.file(
    "[Content_Types].xml",
    typesXml.replace("</Types>", `${contentTypes.join("")}</Types>`),
  );

  return zip.generateAsync({
    type: "uint8array",
    compression: "DEFLATE",
  });
};
