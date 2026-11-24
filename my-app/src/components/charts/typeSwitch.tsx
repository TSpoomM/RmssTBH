"use client";

import type { LanguageMode } from "@/src/lib/navigation";

import { Component } from "react";
import {
  ChartArea,
  ChartBar,
  ChartBarStacked,
  ChartColumn,
  ChartColumnStacked,
  ChartLine,
  ChartNoAxesColumn,
  ChartPie,
  ChartScatter,
  ChartSpline,
  Donut,
  Layers,
  Percent,
  type LucideIcon,
} from "lucide-react";

import { SegmentedControl } from "@/src/components/ui/segmented";
import { getDictionary } from "@/src/i18n/dictionary";

/**
 * The ways a chart can be drawn. Each chart offers only those that suit its
 * data: shares (pie, 100%) and totals (stacked) only where values add up.
 */
export type ChartVariant =
  | "line"
  | "spline"
  | "area"
  | "stackedArea"
  | "column"
  | "stackedColumn"
  | "bar"
  | "dot"
  | "pie"
  | "donut"
  | "stacked"
  | "percent"
  | "grouped";

const variantIcons: Record<ChartVariant, LucideIcon> = {
  line: ChartLine,
  spline: ChartSpline,
  area: ChartArea,
  stackedArea: Layers,
  column: ChartColumn,
  stackedColumn: ChartColumnStacked,
  bar: ChartBar,
  dot: ChartScatter,
  pie: ChartPie,
  donut: Donut,
  stacked: ChartBarStacked,
  percent: Percent,
  grouped: ChartNoAxesColumn,
};

type ChartTypeSwitchProps = {
  language?: LanguageMode;
  onChange: (variant: ChartVariant) => void;
  value: ChartVariant;
  variants: readonly ChartVariant[];
};

/** A row of icon buttons choosing how a chart is drawn, above its top right. */
export class ChartTypeSwitch extends Component<ChartTypeSwitchProps> {
  render() {
    const { language = "th", onChange, value, variants } = this.props;
    const t = getDictionary(language).charts.chartType;

    if (variants.length < 2) return null;

    return (
      <div className="flex justify-end pb-1">
        <SegmentedControl
          iconOnly
          aria-label={t.label}
          options={variants.map((variant) => ({
            id: variant,
            label: t[variant],
            icon: variantIcons[variant],
          }))}
          size="sm"
          tone="quiet"
          value={value}
          onChange={onChange}
        />
      </div>
    );
  }
}
