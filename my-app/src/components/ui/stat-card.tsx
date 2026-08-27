"use client";

import { Component } from "react";
import clsx from "clsx";
import { borderClassNames, type BorderProps } from "@/src/lib/border";
import type {
  DashboardStatId,
  DashboardStatTone,
} from "@/src/core/models/dashboard/dashboard-stat.model";

export type StatCardProps = BorderProps & {
  id: DashboardStatId;
  value: string;
  unit?: string;
  label: string;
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
      label,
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
          "flex flex-col gap-2 p-6 shadow-[0_10px_30px_rgba(15,36,23,0.06)] transition-transform hover:-translate-y-0.5",
          toneBgClass[tone],
          borderClassNames({ bordered, borderColor, borderRadius, borderWidth }),
          className,
        )}
      >
        <p
          className={clsx(
            "text-4xl font-extrabold tabular-nums leading-none sm:text-5xl",
            toneTextClass[tone],
          )}
        >
          {value}
          {unit ? (
            <span className="ml-1 text-xl font-bold sm:text-2xl">{unit}</span>
          ) : null}
        </p>
        <p className={clsx("text-base font-semibold", toneTextClass[tone])}>
          {label}
        </p>
        {description ? (
          <p className="text-sm text-muted">{description}</p>
        ) : null}
      </div>
    );
  }
}
