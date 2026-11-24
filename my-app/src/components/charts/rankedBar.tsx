"use client";

import type { TrendPlotLine } from "@/src/lib/chartData";
import type { LanguageMode } from "@/src/lib/navigation";

import { Component } from "react";
import dynamic from "next/dynamic";

import {
  ChartTypeSwitch,
  type ChartVariant,
} from "@/src/components/charts/typeSwitch";
import { highchartsChartColors } from "@/src/components/charts/column";
import { ThemedPieChart } from "@/src/components/charts/pie";

export { highchartsChartColors };

export type ThemedRankedBarChartItem = {
  name: string;
  value: number;
  color?: string;
};

export type ThemedRankedBarChartProps = {
  /** Offer other ways to draw the chart; on by default. */
  chartTypes?: boolean;
  dataLabelsEnabled?: boolean;
  height?: number;
  items: ThemedRankedBarChartItem[];
  labelWidth?: number;
  language?: LanguageMode;
  maxItems?: number;
  maxValue?: number;
  plotLines?: TrendPlotLine[];
  /** Draw items in the given order instead of largest first. */
  keepOrder?: boolean;
  /**
   * The values are averages bunched far from zero (e.g. %DRC): open as a
   * dot plot on a zoomed axis, each dot on a stem from the first plot line.
   * Bars stay one click away.
   */
  dots?: boolean;
  /**
   * The items are every part of one whole (volumes adding up to the total),
   * so they can be drawn as shares too. Not for averages or a top-N cut.
   */
  shares?: boolean;
  title?: string;
  valueSuffix?: string;
  xAxisTitle?: string;
};

export type RankedBarVariant = Extract<
  ChartVariant,
  "dot" | "bar" | "column" | "donut"
>;

export type ThemedRankedBarChartRendererProps = ThemedRankedBarChartProps & {
  variant: Exclude<RankedBarVariant, "donut">;
};

const ThemedRankedBarChartRenderer = dynamic<ThemedRankedBarChartRendererProps>(
  () =>
    import("@/src/components/charts/rankedBarRenderer").then(
      (module) => module.ThemedRankedBarChartRenderer,
    ),
  {
    ssr: false,
  },
);

export class ThemedRankedBarChart extends Component<
  ThemedRankedBarChartProps,
  { variant: RankedBarVariant | null }
> {
  state: { variant: RankedBarVariant | null } = { variant: null };

  render() {
    const {
      chartTypes = true,
      dots,
      items,
      language,
      shares,
      valueSuffix,
    } = this.props;
    // Lying bars fit long names; upright ones a few short ones; a donut only
    // when the items are the whole.
    const variants: RankedBarVariant[] = [
      ...(dots ? (["dot"] as const) : []),
      "bar",
      "column",
      ...(shares ? (["donut"] as const) : []),
    ];
    const chosen = this.state.variant;
    const variant = chosen && variants.includes(chosen) ? chosen : variants[0];

    return (
      <>
        {chartTypes ? (
          <ChartTypeSwitch
            language={language}
            value={variant}
            variants={variants}
            onChange={(next) =>
              this.setState({ variant: next as RankedBarVariant })
            }
          />
        ) : null}
        {variant === "donut" ? (
          <ThemedPieChart
            chartTypes={false}
            height={420}
            language={language}
            slices={items}
            valueSuffix={valueSuffix}
          />
        ) : (
          <ThemedRankedBarChartRenderer
            key={variant}
            {...this.props}
            variant={variant}
          />
        )}
      </>
    );
  }
}
