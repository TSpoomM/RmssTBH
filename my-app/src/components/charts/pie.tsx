"use client";

import type { LanguageMode } from "@/src/lib/navigation";

import { Component } from "react";
import dynamic from "next/dynamic";

import {
  ChartTypeSwitch,
  type ChartVariant,
} from "@/src/components/charts/typeSwitch";
import { ThemedRankedBarChart } from "@/src/components/charts/rankedBar";

export type ThemedPieChartSlice = {
  name: string;
  value: number;
  color?: string;
};

export type ThemedPieChartProps = {
  /** Offer other ways to draw the chart; on by default. */
  chartTypes?: boolean;
  /**
   * Drawn on a card of the custom page's export canvas: the legend in one
   * tight row at the top right and slimmer margins, so a small card keeps
   * its plot.
   */
  compact?: boolean;
  height?: number;
  innerSizePercent?: number;
  language?: LanguageMode;
  legendEnabled?: boolean;
  /** Fires with the clicked slice's index; makes the slices clickable. */
  onSliceClick?: (index: number) => void;
  /** Pulls this slice out of the ring. */
  selectedIndex?: number;
  slices: ThemedPieChartSlice[];
  title?: string;
  valueSuffix?: string;
};

const ThemedPieChartRenderer = dynamic(
  () =>
    import("@/src/components/charts/pieRenderer").then(
      (module) => module.ThemedPieChartRenderer,
    ),
  {
    ssr: false,
  },
);

type PieVariant = Extract<ChartVariant, "donut" | "pie" | "bar">;

// Shares of a whole: a donut, a full pie, or bars ranked by size, which
// compare close or small slices better.
const pieVariants: PieVariant[] = ["donut", "pie", "bar"];

export class ThemedPieChart extends Component<
  ThemedPieChartProps,
  { variant: PieVariant }
> {
  state = { variant: "donut" as PieVariant };

  render() {
    const {
      chartTypes = true,
      height,
      language,
      slices,
      valueSuffix,
    } = this.props;
    const { variant } = this.state;

    return (
      <>
        {chartTypes ? (
          <ChartTypeSwitch
            language={language}
            value={variant}
            variants={pieVariants}
            onChange={(next) => this.setState({ variant: next as PieVariant })}
          />
        ) : null}
        {variant === "bar" ? (
          <ThemedRankedBarChart
            chartTypes={false}
            height={Math.max(height ?? 0, slices.length * 44 + 90)}
            items={slices}
            language={language}
            valueSuffix={valueSuffix}
            xAxisTitle={valueSuffix?.trim()}
          />
        ) : (
          <ThemedPieChartRenderer
            {...this.props}
            innerSizePercent={
              variant === "pie" ? 0 : this.props.innerSizePercent
            }
          />
        )}
      </>
    );
  }
}
