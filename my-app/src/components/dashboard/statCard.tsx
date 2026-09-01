"use client";

import { Component } from "react";
import clsx from "clsx";
import { borderClassNames, type BorderProps } from "@/src/lib/border";
import type {
  DashboardStatId,
  DashboardStatTone,
} from "@/src/core/models/dashboard/dashboardStat.model";

export type StatCardProps = BorderProps & {
  id: DashboardStatId;
  value: string;
  unit?: string;
  description?: string;
  tone?: DashboardStatTone;
  className?: string;
};

const toneBgClass: Record<DashboardStatTone, string> = {
  accent: "bg-accent-soft",
  success: "bg-success-soft",
  warning: "bg-warning-soft",
  danger: "bg-danger-soft",
};

const toneTextClass: Record<DashboardStatTone, string> = {
  accent: "text-accent",
  success: "text-success",
  warning: "text-warning",
  danger: "text-danger",
};

export class StatCard extends Component<StatCardProps> {
  render() {
    const {
      value,
      unit,
      description,
      tone = "accent",
      bordered,
      borderColor,
      borderRadius = "xl",
      borderWidth,
      className,
    } = this.props;

    return (
      <div
        className={clsx(
          "flex min-w-0 flex-col items-center justify-center gap-1.5 p-4 text-center shadow-[0_10px_30px_rgba(15,36,23,0.06)] transition-transform hover:-translate-y-0.5",
          toneBgClass[tone],
          borderClassNames({
            bordered,
            borderColor,
            borderRadius,
            borderWidth,
          }),
          className,
        )}
      >
        <div
          className={clsx(
            "flex min-w-0 flex-col items-center gap-x-1 gap-y-1",
            toneTextClass[tone],
          )}
        >
          <span className="min-w-0 break-words text-[clamp(1.9rem,2.8vw,3.2rem)] font-extrabold leading-none tabular-nums">
            {value}
          </span>
          {unit ? (
            <span className="shrink-0 text-base font-bold leading-none sm:text-lg">
              {unit}
            </span>
          ) : null}
        </div>
        {description ? (
          <p className="text-xs leading-snug text-muted sm:text-sm">
            {description}
          </p>
        ) : null}
      </div>
    );
  }
}
