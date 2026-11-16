"use client";

import type { TrendPlotLine } from "@/src/lib/chartData";
import type { LanguageMode } from "@/src/lib/navigation";

import { Component } from "react";
import dynamic from "next/dynamic";

import {
  ChartTypeSwitch,
  type ChartVariant,
} from "@/src/components/charts/chartTypeSwitch";

// A 10-colour categorical palette for chart series/slices, in earthy tones that
// sit with the site's green theme. Most charts here sort largest-first and
// color by index (see rankedBarRenderer, buildStackedBarData), so index 0 is a
// deep theme green — the biggest bar/slice/stack reads as green. Every other
// entry is a different hue family (no second green, one blue, one purple...),
// and light/dark shades alternate so neighbouring stacks never look alike.
//
// Each entry is a CSS custom property (defined per theme in globals.css)
// rather than a literal hex value, so charts stay legible after a dark-mode
// toggle: the browser resolves the var() at paint time, same as every other
// themed color in this app (see e.g. Tooltip's `borderColor="var(--accent)"`).
// Highcharts applies these as plain SVG fill/stroke values, so this works
// everywhere except where a color is resolved in JS (Highcharts.color(...));
// avoid that with this palette — see drcBreakdown.ts's use of point `opacity`
// instead of pre-blending a color for its faded pie slices.
export const highchartsChartColors = [
  "var(--chart-1)", // deep green (largest value)
  "var(--chart-2)", // mustard
  "var(--chart-3)", // blue
  "var(--chart-4)", // terracotta
  "var(--chart-5)", // sky blue
  "var(--chart-6)", // plum
  "var(--chart-7)", // sage
  "var(--chart-8)", // rose
  "var(--chart-9)", // brown
  "var(--chart-10)", // lavender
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
