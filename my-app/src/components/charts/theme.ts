import type { TrendPlotLine } from "@/src/lib/chartData";

/*
 * The one look every Highcharts chart in the app shares: quiet chrome
 * (hairline solid gridlines, muted medium-weight axis text), a soft floating
 * tooltip, round legend swatches, and bars rounded only at their data end.
 * The data is the only thing that should be loud.
 *
 * Colors are CSS custom properties (globals.css) so both themes resolve at
 * paint time. The tooltip shadow is a literal rgba because Highcharts builds
 * it as an SVG filter, where var() does not resolve.
 */

export const chartFont = "var(--font-sans)";

/** Single-series bars and columns: one hue, so length — not color — carries the value. */
export const singleSeriesColor = "var(--chart-1)";

export const axisLabelStyle = {
  color: "var(--muted)",
  fontSize: "12px",
  fontWeight: "500",
};

/** Category names that are the subject of a ranked chart. */
export const categoryLabelStyle = {
  color: "var(--foreground)",
  fontSize: "13px",
  fontWeight: "600",
};

export const axisTitleStyle = {
  color: "var(--muted)",
  fontSize: "12px",
  fontWeight: "500",
};

export const dataLabelStyle = {
  color: "var(--foreground)",
  fontSize: "12px",
  fontWeight: "600",
  textOutline: "none",
};

/** Text set inside a colored fill (stacked segments). */
export const insideLabelStyle = {
  color: "#ffffff",
  fontSize: "11px",
  fontWeight: "600",
  textOutline: "none",
};

export const chartGrid = {
  gridLineColor: "var(--chart-grid)",
  gridLineDashStyle: "Solid" as const,
  gridLineWidth: 1,
};

export const chartAxisLine = {
  lineColor: "var(--chart-axis)",
  tickColor: "var(--chart-axis)",
};

/** A soft band behind the hovered category (bars and columns). */
export const bandCrosshair = {
  color: "var(--chart-crosshair)",
};

/** A hairline through the hovered point (lines and areas). */
export const lineCrosshair = {
  color: "var(--chart-axis)",
  dashStyle: "Solid" as const,
  width: 1,
};

/** Bars: 4px rounded at the value end, square on the baseline and inside a stack. */
export const barEnds = {
  radius: 4,
  scope: "stack" as const,
  where: "end" as const,
};

export const chartTooltip = {
  backgroundColor: "var(--overlay)",
  borderColor: "var(--separator)",
  borderRadius: 10,
  borderWidth: 1,
  padding: 12,
  shadow: {
    color: "rgba(16, 42, 30, 0.10)",
    offsetX: 0,
    offsetY: 4,
    opacity: 1,
    width: 12,
  },
  style: {
    color: "var(--overlay-foreground)",
    fontSize: "13px",
    lineHeight: "20px",
  },
  headerFormat:
    '<span style="font-size:12px;color:var(--muted);font-weight:500">{point.key}</span><br/>',
};

export const chartLegend = {
  itemDistance: 20,
  itemHiddenStyle: {
    color: "var(--field-placeholder)",
    textDecoration: "line-through",
  },
  itemHoverStyle: {
    color: "var(--accent)",
  },
  itemMarginBottom: 4,
  itemStyle: {
    color: "var(--foreground)",
    fontSize: "12.5px",
    fontWeight: "500",
  },
  margin: 16,
  symbolHeight: 10,
  symbolRadius: 5,
  symbolWidth: 10,
};

/**
 * The legend for charts on cards of any size (the custom page and its
 * exported pages): one tight row in the top right, above the plot, instead
 * of a row of its own under it. Two lines at most; more series page with
 * arrows, so the plot keeps its height in a small card.
 */
export const compactLegend = {
  ...chartLegend,
  align: "right" as const,
  verticalAlign: "top" as const,
  layout: "horizontal" as const,
  margin: 6,
  padding: 2,
  itemDistance: 14,
  itemMarginBottom: 0,
  itemMarginTop: 0,
  maxHeight: 40,
  symbolHeight: 9,
  symbolWidth: 9,
  itemStyle: {
    ...chartLegend.itemStyle,
    fontSize: "12px",
  },
  navigation: {
    activeColor: "var(--accent)",
    inactiveColor: "var(--separator)",
    arrowSize: 9,
    style: { color: "var(--muted)", fontSize: "11px" },
  },
};

/** Margins around a compact chart: top, right, bottom, left. */
export const compactSpacing: [number, number, number, number] = [8, 12, 10, 8];

/*
 * Sizes. Charts that share a row share a height, so the cards line up and
 * the plots start and end on the same lines. A row of ranked bars takes its
 * height from the longer list, so every bar in the row is the same thickness.
 */
export const chartHeights = {
  /** Monthly trends, and anything set beside one. */
  standard: 360,
  /** Shares of a whole (donut), standing alone. */
  donut: 400,
} as const;

const barRowPitch = 44;
const barChrome = 100;

/** Height of a ranked bar chart listing `count` items: never below `min`. */
export const rankedBarHeight = (
  count: number,
  min: number = chartHeights.standard,
) => Math.max(min, count * barRowPitch + barChrome);

/** One height for a row of ranked bar charts: fits the longest list. */
export const rankedBarRowHeight = (
  counts: number[],
  min: number = chartHeights.standard,
) => rankedBarHeight(Math.max(0, ...counts), min);

/** A target or threshold line across the plot, labelled at its right end. */
export const toPlotLine = (line: TrendPlotLine, zIndex = 4) => ({
  color: line.color,
  dashStyle: "ShortDash" as const,
  label: {
    align: "right" as const,
    style: { color: line.color, fontSize: "12px", fontWeight: "600" },
    text: line.label,
    x: -4,
  },
  value: line.value,
  width: 1.5,
  zIndex,
});
