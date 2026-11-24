import type {
  AnalysisChartType,
  AnalysisMetricModel,
  AnalysisSplit,
} from "@/src/core/models/analysis";
import type {
  AnalysisCanvasModel,
  AnalysisTextAlign,
  AnalysisTextBox,
  AnalysisTextStyle,
  AnalysisWidgetFilter,
  AnalysisWidgetModel,
  AnalysisWidgetSettings,
  AnalysisWidgetSpan,
} from "@/src/core/models/analysis";

import {
  getDefaultChartType,
  getMetricChartTypes,
} from "@/src/core/domain/analysis/metrics";
import {
  customMetricId,
  parseQuery,
  serializeQuery,
} from "@/src/core/domain/analysis/builder";
import {
  analysisLimitOptions,
  analysisSpanOptions,
  defaultWidgetSettings,
  fitWidgetSettings,
  maxAnalysisTitleLength,
  maxAnalysisWidgets,
  resolveWidgetMetric,
} from "@/src/core/domain/analysis/widgets";
import {
  canvasTextAligns,
  canvasTextStyles,
  canvasThemes,
  defaultCanvas,
  maxCanvasPages,
  maxCanvasTextLength,
  maxCanvasTexts,
  minTextSize,
  parseFrame,
  serializeFrame,
} from "@/src/core/domain/analysis/canvas";
import {
  parseSheetPlace,
  serializeSheetPlace,
} from "@/src/lib/export/sheetLayout";
import {
  buildFilterQuery,
  maxFilterValues,
  parseFilterRecord,
  searchParamsToRecord,
} from "@/src/lib/dashboard/filter";

// Analysis widgets in the page's URL: each widget is one `w` parameter,
// written with only the settings that differ from its metric's defaults.
export const widgetParamKey = "w";
/**
 * The saved view the page was opened from, so it stays the one being
 * edited after its charts change (and after a reload). Never saved itself:
 * sanitizeAnalysisQuery leaves it out.
 */
export const viewParamKey = "view";

/** `query` with the saved view `id` marked as open, or no view. */
export const withViewParam = (query: string, id: number | null) => {
  const params = new URLSearchParams(query.replace(/^\?/, ""));

  params.delete(viewParamKey);
  if (id !== null) params.set(viewParamKey, String(id));
  const next = params.toString();

  return next ? `?${next}` : "";
};

/**
 * The template marked open in `search`, if any: a saved one's id, or a
 * built-in's negative one.
 */
export const readViewParam = (search: string) => {
  const id = Number(
    new URLSearchParams(search.replace(/^\?/, "")).get(viewParamKey),
  );

  return Number.isInteger(id) && id !== 0 ? id : null;
};

const sortOrders = ["desc", "asc", "name"] as const;
const periods = ["month", "quarter", "year"] as const;
const summaries = ["latest", "average", "total"] as const;
const heights = ["sm", "md", "lg"] as const;
const datePattern = /^\d{4}-\d{2}-\d{2}$/;

const pickOption = <T extends string>(
  options: readonly T[],
  value: string | undefined,
) => options.find((option) => option === value);

/**
 * `metricId.chartType.span[.settings]`, e.g. `drc-monthly.line.2.p=quarter;g=total`.
 * Only settings that differ from the metric's defaults are written, so a plain
 * widget stays as short as before. Values are percent-encoded, so `;`, `=` and
 * `|` inside a title or material name cannot break the format.
 */
const widgetPartSeparator = ".";

const serializeSpan = (span: AnalysisWidgetSpan) =>
  span === 3 ? "1" : span === 6 ? "2" : `s${span}`;

const parseSpan = (value: string | undefined): AnalysisWidgetSpan => {
  // "1" and "2" are the half and full widths of the original two-column grid.
  if (value === "2") return 6;
  const sixths = Number(value?.startsWith("s") ? value.slice(1) : NaN);

  return analysisSpanOptions.find((span) => span === sixths) ?? 3;
};

const encodeList = (values: string[]) =>
  values.map(encodeURIComponent).join("|");
const decodeList = (value: string) =>
  value
    .split("|")
    .map((entry) => {
      try {
        return decodeURIComponent(entry).trim();
      } catch {
        return "";
      }
    })
    .filter(Boolean)
    .slice(0, maxFilterValues);

const serializeSettings = (
  metric: AnalysisMetricModel,
  settings: AnalysisWidgetSettings,
) => {
  const defaults = defaultWidgetSettings(metric);
  const { filter } = settings;
  const entries: [string, string | undefined][] = [
    ["n", settings.title ? encodeURIComponent(settings.title) : undefined],
    [
      "l",
      settings.limit !== defaults.limit ? String(settings.limit) : undefined,
    ],
    ["s", settings.sort !== defaults.sort ? settings.sort : undefined],
    ["p", settings.period !== defaults.period ? settings.period : undefined],
    ["g", settings.split !== defaults.split ? settings.split : undefined],
    ["k", settings.summary !== defaults.summary ? settings.summary : undefined],
    [
      "d",
      settings.dataLabels !== defaults.dataLabels
        ? settings.dataLabels
          ? "1"
          : "0"
        : undefined,
    ],
    ["a", settings.averageLine ? "1" : undefined],
    ["t", settings.target !== undefined ? String(settings.target) : undefined],
    ["h", settings.height !== defaults.height ? settings.height : undefined],
    [
      "f",
      filter.factoryCodes?.length ? encodeList(filter.factoryCodes) : undefined,
    ],
    [
      "m",
      filter.materialDescriptions?.length
        ? encodeList(filter.materialDescriptions)
        : undefined,
    ],
    ["from", filter.fromDate],
    ["to", filter.toDate],
    ["y", filter.currentYear ? "1" : undefined],
    ["lm", filter.lastMonths ? String(filter.lastMonths) : undefined],
  ];

  return entries
    .filter((entry): entry is [string, string] => entry[1] !== undefined)
    .map(([key, value]) => `${key}=${value}`)
    .join(";");
};

const parseSettings = (
  metric: AnalysisMetricModel,
  value: string,
): AnalysisWidgetSettings => {
  const raw = new Map(
    value
      .split(";")
      .map((entry) => {
        const index = entry.indexOf("=");

        return index > 0
          ? ([entry.slice(0, index), entry.slice(index + 1)] as const)
          : null;
      })
      .filter((entry): entry is readonly [string, string] => entry !== null),
  );
  const decode = (text: string | undefined) => {
    try {
      return text ? decodeURIComponent(text).trim() : undefined;
    } catch {
      return undefined;
    }
  };
  const limit = Number(raw.get("l"));
  const target = Number(raw.get("t"));
  const date = (text: string | undefined) =>
    text && datePattern.test(text) ? text : undefined;
  const filter: AnalysisWidgetFilter = {};
  const factoryCodes = raw.has("f") ? decodeList(raw.get("f")!) : [];
  const materials = raw.has("m") ? decodeList(raw.get("m")!) : [];

  if (factoryCodes.length) filter.factoryCodes = factoryCodes;
  if (materials.length) filter.materialDescriptions = materials;
  if (date(raw.get("from"))) filter.fromDate = raw.get("from");
  if (date(raw.get("to"))) filter.toDate = raw.get("to");
  if (raw.get("y") === "1") filter.currentYear = true;
  const lastMonths = Number(raw.get("lm"));

  if (Number.isInteger(lastMonths) && lastMonths >= 1 && lastMonths <= 36) {
    filter.lastMonths = lastMonths;
  }

  return fitWidgetSettings(metric, {
    title: decode(raw.get("n"))?.slice(0, maxAnalysisTitleLength) || undefined,
    ...(analysisLimitOptions.some((option) => option === limit)
      ? { limit }
      : {}),
    ...(pickOption(sortOrders, raw.get("s"))
      ? { sort: pickOption(sortOrders, raw.get("s")) }
      : {}),
    ...(pickOption(periods, raw.get("p"))
      ? { period: pickOption(periods, raw.get("p")) }
      : {}),
    ...(raw.has("g") ? { split: raw.get("g") as AnalysisSplit } : {}),
    ...(pickOption(summaries, raw.get("k"))
      ? { summary: pickOption(summaries, raw.get("k")) }
      : {}),
    ...(raw.has("d") ? { dataLabels: raw.get("d") === "1" } : {}),
    averageLine: raw.get("a") === "1",
    target: raw.has("t") && Number.isFinite(target) ? target : undefined,
    ...(pickOption(heights, raw.get("h"))
      ? { height: pickOption(heights, raw.get("h")) }
      : {}),
    filter,
  });
};

export const serializeAnalysisWidget = (widget: AnalysisWidgetModel) => {
  const metric = resolveWidgetMetric(widget);
  // A custom chart's query leads its settings: `q=tons~drc~province~`.
  const settings = [
    widget.query ? `q=${serializeQuery(widget.query)}` : "",
    metric ? serializeSettings(metric, widget.settings) : "",
    widget.frame ? `xy=${serializeFrame(widget.frame)}` : "",
    widget.sheet ? `xl=${serializeSheetPlace(widget.sheet)}` : "",
  ]
    .filter(Boolean)
    .join(";");

  return [
    widget.metricId,
    widget.chartType,
    serializeSpan(widget.span),
    settings,
  ]
    .filter(Boolean)
    .join(widgetPartSeparator);
};

const parseAnalysisWidget = (value: string): AnalysisWidgetModel | null => {
  const [metricId, chartType, span, ...rest] = value.split(widgetPartSeparator);
  const settingsText = rest.join(widgetPartSeparator);
  const query =
    metricId === customMetricId
      ? parseQuery(/(?:^|;)q=([^;]*)/.exec(settingsText)?.[1])
      : undefined;
  const metric = resolveWidgetMetric({
    metricId: (metricId ?? "") as AnalysisWidgetModel["metricId"],
    query,
  });

  if (!metric) {
    return null;
  }

  // Any chart type the metric (or built chart) can be drawn as, the free
  // types included; anything else falls back to its default.
  const allowedCharts = getMetricChartTypes(metric);
  const frame = parseFrame(/(?:^|;)xy=([^;]*)/.exec(settingsText)?.[1]);
  const sheet = parseSheetPlace(/(?:^|;)xl=([^;]*)/.exec(settingsText)?.[1]);

  return {
    ...(frame ? { frame } : {}),
    ...(sheet ? { sheet } : {}),
    metricId: metric.id,
    ...(query ? { query } : {}),
    chartType: allowedCharts.includes(chartType as AnalysisChartType)
      ? (chartType as AnalysisChartType)
      : getDefaultChartType(metric),
    span: parseSpan(span),
    settings: parseSettings(metric, settingsText),
  };
};

export const parseAnalysisWidgets = (
  value: string | string[] | undefined,
): AnalysisWidgetModel[] => {
  const values = Array.isArray(value) ? value : value ? [value] : [];

  return values
    .map((entry) => parseAnalysisWidget(entry.trim()))
    .filter((widget): widget is AnalysisWidgetModel => widget !== null)
    .slice(0, maxAnalysisWidgets);
};

// `baseParams` carries the active filter so widget edits keep it.
export const buildAnalysisQuery = (
  widgets: AnalysisWidgetModel[],
  baseParams?: URLSearchParams,
  canvas?: AnalysisCanvasModel,
) => {
  const params = new URLSearchParams(baseParams);

  params.delete(widgetParamKey);
  widgets
    .slice(0, maxAnalysisWidgets)
    .forEach((widget) =>
      params.append(widgetParamKey, serializeAnalysisWidget(widget)),
    );
  if (canvas) writeCanvas(params, canvas);

  const query = params.toString();

  return query ? `?${query}` : "";
};

// Rebuilds a query from only the params this page understands, so a saved view
// can never carry along anything else that ends up in the URL.
export const sanitizeAnalysisQuery = (search: string) => {
  const params = new URLSearchParams(
    search.startsWith("?") ? search.slice(1) : search,
  );
  const record = searchParamsToRecord(params);
  const filter = parseFilterRecord(record);
  const widgets = parseAnalysisWidgets(params.getAll(widgetParamKey));
  const filterQuery = buildFilterQuery(filter);

  return buildAnalysisQuery(
    widgets,
    new URLSearchParams(
      filterQuery.startsWith("?") ? filterQuery.slice(1) : "",
    ),
    parseAnalysisCanvas(record),
  );
};

// The canvas in the URL: each text one `tx` (`frame~style-align~words`),
// and the page count and theme only where they differ from the default.
export const canvasParamKeys = {
  texts: "tx",
  pages: "pages",
  theme: "theme",
} as const;

const textStyleCodes: Record<AnalysisTextStyle, string> = {
  title: "t",
  heading: "h",
  body: "b",
  note: "n",
};
const textAlignCodes: Record<AnalysisTextAlign, string> = {
  left: "l",
  center: "c",
  right: "r",
};

export const serializeTextBox = ({
  frame,
  text,
  style,
  align,
}: AnalysisTextBox) =>
  `${serializeFrame(frame)}~${textStyleCodes[style]}${textAlignCodes[align]}~${encodeURIComponent(text)}`;

export const parseTextBox = (value: string): AnalysisTextBox | null => {
  const [frameText, codes = "", ...words] = value.split("~");
  const frame = parseFrame(frameText, minTextSize);
  const style = canvasTextStyles.find(
    (item) => textStyleCodes[item] === codes[0],
  );
  const align =
    canvasTextAligns.find((item) => textAlignCodes[item] === codes[1]) ??
    "left";
  let text = "";

  try {
    text = decodeURIComponent(words.join("~"));
  } catch {
    return null;
  }

  return frame && style
    ? { frame, style, align, text: text.slice(0, maxCanvasTextLength) }
    : null;
};

export const parseAnalysisCanvas = (
  record: Record<string, string | string[] | undefined>,
): AnalysisCanvasModel => {
  const all = (value: string | string[] | undefined) =>
    Array.isArray(value) ? value : value ? [value] : [];
  const one = (value: string | string[] | undefined) => all(value)[0];
  const pages = Number(one(record[canvasParamKeys.pages]));
  const theme = canvasThemes.find(
    (item) => item === one(record[canvasParamKeys.theme]),
  );

  return {
    pages:
      Number.isInteger(pages) && pages >= 1
        ? Math.min(pages, maxCanvasPages)
        : defaultCanvas.pages,
    theme: theme ?? defaultCanvas.theme,
    texts: all(record[canvasParamKeys.texts])
      .map(parseTextBox)
      .filter((text): text is AnalysisTextBox => text !== null)
      .slice(0, maxCanvasTexts),
  };
};

const writeCanvas = (params: URLSearchParams, canvas: AnalysisCanvasModel) => {
  Object.values(canvasParamKeys).forEach((key) => params.delete(key));
  canvas.texts
    .slice(0, maxCanvasTexts)
    .forEach((text) =>
      params.append(canvasParamKeys.texts, serializeTextBox(text)),
    );
  if (canvas.pages > 1) {
    params.set(canvasParamKeys.pages, String(canvas.pages));
  }
  if (canvas.theme !== defaultCanvas.theme) {
    params.set(canvasParamKeys.theme, canvas.theme);
  }
};
