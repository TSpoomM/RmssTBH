"use client";

import { Component } from "react";
import clsx from "clsx";
import type { DashboardStatTone } from "@/src/core/models/dashboard/dashboardStat.model";

export type KpiTileProps = {
  label: string;
  value: string;
  unit?: string;
  hint?: string;
  tone?: DashboardStatTone;
};

const toneBarClass: Record<DashboardStatTone, string> = {
  accent: "bg-accent",
  success: "bg-success",
  warning: "bg-warning",
  danger: "bg-danger",
};

const toneTextClass: Record<DashboardStatTone, string> = {
  accent: "text-accent",
  success: "text-success",
  warning: "text-warning",
  danger: "text-danger",
};

export class KpiTile extends Component<KpiTileProps> {
  render() {
    const { label, value, unit, hint, tone = "accent" } = this.props;

    return (
      <div className="relative flex min-w-0 flex-col gap-1 overflow-hidden rounded-2xl border border-separator/70 bg-surface py-4 pl-5 pr-4">
        <span
          aria-hidden
          className={clsx(
            "absolute inset-y-0 left-0 w-1.5",
            toneBarClass[tone],
          )}
        />
        <p className="truncate text-xs font-semibold text-muted">{label}</p>
        <p className="flex min-w-0 items-baseline gap-1.5">
          <span
            className={clsx(
              "truncate text-2xl font-extrabold tabular-nums leading-tight sm:text-3xl",
              toneTextClass[tone],
            )}
            title={value}
          >
            {value}
          </span>
          {unit ? (
            <span className="shrink-0 text-sm font-bold text-muted">
              {unit}
            </span>
          ) : null}
        </p>
        {hint ? (
          <p className="truncate text-xs text-muted" title={hint}>
            {hint}
          </p>
        ) : null}
      </div>
    );
  }
}

export class KpiRow extends Component<{ children: React.ReactNode }> {
  render() {
    const { children } = this.props;

    return (
      <section className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {children}
      </section>
    );
  }
}
