"use client";

import type { TrendPlotLine } from "@/src/lib/chartData";
import type { LanguageMode } from "@/src/lib/navigation";

import { Component } from "react";
import dynamic from "next/dynamic";

import {
  ChartTypeSwitch,
  type ChartVariant,
} from "@/src/components/charts/typeSwitch";

// A 10-colour categorical palette for series, slices and stack parts, led by
// the site's emerald, then blue and orange. Red, which reads as a warning,
// comes last. A single series of bars is not categorical: it takes slot 1 for
// every bar (see charts/theme.ts), so length alone carries the value. The
// order keeps every pair of neighbours distinct, colour-blind vision
// included (see globals.css).
//
// Each entry is a CSS custom property (defined per theme in globals.css)
// rather than a literal hex value, so charts stay legible after a dark-mode
// toggle: the browser resolves the var() at paint time, same as every other
// themed color in this app (see e.g. Tooltip's `borderColor="var(--accent)"`).
// Highcharts applies these as plain SVG fill/stroke values, so this works
// everywhere except where a color is resolved in JS (Highcharts.color(...));
// avoid that with this palette — see drc/breakdown.ts's use of point `opacity`
// instead of pre-blending a color for its faded pie slices.
export const highchartsChartColors = [
  "var(--chart-1)", // emerald
  "var(--chart-2)", // blue
  "var(--chart-3)", // orange
  "var(--chart-4)", // violet
  "var(--chart-5)", // gold
  "var(--chart-6)", // teal
  "var(--chart-7)", // olive
  "var(--chart-8)", // rose
  "var(--chart-9)", // sky
  "var(--chart-10)", // red
];

export type ThemedColumnChartSeries = {
  name: string;
  data: number[];
  color?: string;
};

export type ThemedColumnChartProps = {
  categories: string[];
  /** Offer other ways to draw the chart; on by default. */
  chartTypes?: boolean;
  /**
   * Drawn on a card of the custom page's export canvas: the legend in one
   * tight row at the top right and slimmer margins, so a small card keeps
   * its plot.
   */
  compact?: boolean;
  dataLabelsEnabled?: boolean;
  height?: number;
  language?: LanguageMode;
  legendEnabled?: boolean;
  maxValue?: number;
  minValue?: number;
  plotLines?: TrendPlotLine[];
  series: ThemedColumnChartSeries[];
  showStackLabels?: boolean;
  stackLabelMinValue?: number;
  stacked?: boolean;
  title?: string;
  valueSuffix?: string;
  xAxisTitle?: string;
  yAxisTitle?: string;
};

export type ThemedColumnChartVariant = Extract<
  ChartVariant,
  "column" | "bar" | "line" | "area" | "stackedColumn" | "percent" | "grouped"
>;

export type ThemedColumnChartRendererProps = ThemedColumnChartProps & {
  variant: ThemedColumnChartVariant;
};

const ThemedColumnChartRenderer = dynamic<ThemedColumnChartRendererProps>(
  () =>
    import("@/src/components/charts/columnRenderer").then(
      (module) => module.ThemedColumnChartRenderer,
    ),
  {
    ssr: false,
  },
);

// Stacked parts: their totals, their shares (100%), or side by side. Plain
// values: upright or lying bars (long names read better lying), or a line or
// area for a sequence such as months.
const getColumnVariants = ({
  stacked,
}: ThemedColumnChartProps): ThemedColumnChartVariant[] =>
  stacked
    ? ["stackedColumn", "percent", "grouped"]
    : ["column", "bar", "line", "area"];

export class ThemedColumnChart extends Component<
  ThemedColumnChartProps,
  { variant: ThemedColumnChartVariant | null }
> {
  state = { variant: null };

  render() {
    const { chartTypes = true, language } = this.props;
    const variants = getColumnVariants(this.props);
    const chosen: ThemedColumnChartVariant | null = this.state.variant;
    const variant = chosen && variants.includes(chosen) ? chosen : variants[0];

    return (
      <>
        {chartTypes ? (
          <ChartTypeSwitch
            language={language}
            value={variant}
            variants={variants}
            onChange={(next) =>
              this.setState({ variant: next as ThemedColumnChartVariant })
            }
          />
        ) : null}
        <ThemedColumnChartRenderer
          key={variant}
          {...this.props}
          variant={variant}
        />
      </>
    );
  }
}
