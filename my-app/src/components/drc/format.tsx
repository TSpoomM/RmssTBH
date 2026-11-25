"use client";

import type { LanguageMode } from "@/src/lib/navigation";

import { Component } from "react";

import { getDictionary } from "@/src/i18n/dictionary";

/** A difference in %DRC points, always with its sign. */
export const signedFormatter = new Intl.NumberFormat("th-TH", {
  maximumFractionDigits: 2,
  minimumFractionDigits: 2,
  signDisplay: "exceptZero",
});

/** Above the overall %DRC reads as good, below as a warning. */
export const drcToneClass = (averageDrc: number, overallDrc: number | null) =>
  overallDrc === null
    ? "text-foreground"
    : averageDrc >= overallDrc
      ? "text-success"
      : "text-warning";

/** In place of a chart or table without data. */
export class DrcNoData extends Component<{ language: LanguageMode }> {
  render() {
    return (
      <div className="grid min-h-[11.1111rem] place-items-center rounded-md border border-dashed border-separator bg-surface-secondary text-sm font-semibold text-muted">
        {getDictionary(this.props.language).pages.drc.noData}
      </div>
    );
  }
}
