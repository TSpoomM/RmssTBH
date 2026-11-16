"use client";

import type { LanguageMode } from "@/src/lib/navigation";

import { Component } from "react";
import clsx from "clsx";
import {
  ChartArea,
  ChartBar,
  ChartBarStacked,
  ChartColumn,
  ChartColumnStacked,
  ChartLine,
  ChartNoAxesColumn,
  ChartPie,
  ChartSpline,
  Donut,
  Layers,
  Percent,
  type LucideIcon,
} from "lucide-react";

import { Button } from "@/src/components/ui/button";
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
        <div
          aria-label={t.label}
          className="inline-flex rounded-lg border border-separator bg-surface-secondary/60 p-0.5"
          role="radiogroup"
        >
          {variants.map((variant) => {
            const Icon = variantIcons[variant];
            const isActive = variant === value;

            return (
              <Button.Native
                key={variant}
                aria-checked={isActive}
                aria-label={t[variant]}
                className={clsx(
                  "grid size-7 place-items-center rounded-md transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent",
                  isActive
                    ? "bg-surface text-accent shadow-sm"
                    : "text-muted hover:text-foreground",
                )}
                role="radio"
                title={t[variant]}
                type="button"
                onClick={() => onChange(variant)}
              >
                <Icon aria-hidden size={15} />
              </Button.Native>
            );
          })}
        </div>
      </div>
    );
  }
}
