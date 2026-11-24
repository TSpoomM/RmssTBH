"use client";

import type { TrendPlotLine } from "@/src/lib/chartData";
import type { LanguageMode } from "@/src/lib/navigation";

import { Component } from "react";
import dynamic from "next/dynamic";

import {
  ChartTypeSwitch,
  type ChartVariant,
} from "@/src/components/charts/typeSwitch";

export type ThemedLineChartSeries = {
  name: string;
  data: (number | null)[];
  color?: string;
  dashed?: boolean;
};

export type ThemedLineChartProps = {
  /** The values add up (volumes, counts), so stacked totals make sense. */
  additive?: boolean;
  categories: string[];
  /**
   * Drawn on a card of the custom page's export canvas: the legend in one
   * tight row at the top right and slimmer margins, so a small card keeps
   * its plot.
   */
  compact?: boolean;
  /** Offer other ways to draw the chart; on by default. */
  chartTypes?: boolean;
  dataLabelsEnabled?: boolean;
  height?: number;
  language?: LanguageMode;
  legendEnabled?: boolean;
  plotLines?: TrendPlotLine[];
  series: ThemedLineChartSeries[];
  valueDecimals?: number;
  valueSuffix?: string;
  xAxisTitle?: string;
  yAxisTitle?: string;
  yMax?: number;
  yMin?: number;
};

export type ThemedLineChartVariant = Extract<
  ChartVariant,
  "line" | "spline" | "area" | "stackedArea" | "column" | "stackedColumn"
>;

export type ThemedLineChartRendererProps = ThemedLineChartProps & {
  variant: ThemedLineChartVariant;
};

const ThemedLineChartRenderer = dynamic<ThemedLineChartRendererProps>(
  () =>
    import("@/src/components/charts/lineRenderer").then(
      (module) => module.ThemedLineChartRenderer,
    ),
  {
    ssr: false,
  },
);

// A trend over time: lines, a smooth line, an area or columns; stacked totals
// too when its several series add up.
const getLineVariants = ({
  additive,
  series,
}: ThemedLineChartProps): ThemedLineChartVariant[] => [
  "line",
  "spline",
  "area",
  "column",
  ...(additive && series.length > 1
    ? (["stackedArea", "stackedColumn"] as const)
    : []),
];

export class ThemedLineChart extends Component<
  ThemedLineChartProps,
  { variant: ThemedLineChartVariant }
> {
  state = { variant: "line" as ThemedLineChartVariant };

  render() {
    const { chartTypes = true, language } = this.props;
    const variants = getLineVariants(this.props);
    // A choice the data no longer allows falls back to lines.
    const variant = variants.includes(this.state.variant)
      ? this.state.variant
      : "line";

    return (
      <>
        {chartTypes ? (
          <ChartTypeSwitch
            language={language}
            value={variant}
            variants={variants}
            onChange={(next) =>
              this.setState({ variant: next as ThemedLineChartVariant })
            }
          />
        ) : null}
        <ThemedLineChartRenderer
          key={variant}
          {...this.props}
          variant={variant}
        />
      </>
    );
  }
}
