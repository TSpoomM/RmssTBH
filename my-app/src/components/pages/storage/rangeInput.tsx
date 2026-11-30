"use client";

import { Component } from "react";
import clsx from "clsx";

import { Input } from "@/src/components/ui/input";

/** The card's own words, from the page's dictionary. */
export type RangeInputText = {
  /** No limit set. */
  none: string;
  /** "Passes when …", given the accepted range in words. */
  passes: (range: string) => string;
  /** The tolerance needs a limit first. */
  toleranceNeedsLimit: string;
  /** Placeholder of an empty tolerance: none. */
  noTolerance: string;
};

// A number typed in a field, or null when it is empty or not a number.
const numberOf = (text: string | undefined) => {
  const trimmed = text?.trim() ?? "";

  if (!trimmed) return null;
  const value = Number(trimmed);

  return Number.isFinite(value) ? value : null;
};

// Rounds away the float noise of adding a tolerance (70 - 0.1).
const tidy = (value: number) => String(Number(value.toFixed(6)));

// What passes, in words: "≥ 67 (70 − 3)", "68 – 82", or null with no limit.
const summarizeRange = (
  minText: string,
  maxText: string,
  toleranceText: string | undefined,
  text: RangeInputText,
) => {
  const min = numberOf(minText);
  const max = numberOf(maxText);
  const tolerance = numberOf(toleranceText) ?? 0;

  if (min === null && max === null) return null;
  const low = min === null ? null : min - tolerance;
  const high = max === null ? null : max + tolerance;
  const range =
    low !== null && high !== null
      ? `${tidy(low)} – ${tidy(high)}`
      : low !== null
        ? `≥ ${tidy(low)}`
        : `≤ ${tidy(high as number)}`;
  const how = tolerance
    ? ` (${[
        min === null ? null : `${tidy(min)} − ${tidy(tolerance)}`,
        max === null ? null : `${tidy(max)} + ${tidy(tolerance)}`,
      ]
        .filter(Boolean)
        .join(", ")})`
    : "";

  return { words: text.passes(range) + how, hasTolerance: tolerance > 0 };
};

/** One quality's row in a `RangeTable`. */
export type RangeTableRow = {
  key: string;
  label: string;
  min: string;
  max: string;
  tolerance: string;
};

type RangeTableProps = {
  rows: RangeTableRow[];
  /** The column headings, also each field's caption on a phone. */
  headings: { quality: string; min: string; max: string; tolerance: string };
  text: RangeInputText;
  isDisabled?: boolean;
  onChange: (key: string, range: { min: string; max: string }) => void;
  onToleranceChange: (key: string, tolerance: string) => void;
};

const tableColumns =
  "sm:grid sm:grid-cols-[minmax(7.5rem,1.2fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,0.8fr)] sm:items-center sm:gap-3";

/**
 * Every quality's limits as one table: a row per quality with its minimum,
 * maximum and accepted deviation in columns that line up, and what passes
 * under its name. A row with a limit set is marked in the accent.
 */
export class RangeTable extends Component<RangeTableProps> {
  private renderField(
    caption: string,
    sign: string,
    value: string,
    label: string,
    onChange: (value: string) => void,
    tone: "accent" | "warning" = "accent",
    isOff = false,
    placeholder = "—",
  ) {
    return (
      <label
        className={clsx("flex min-w-0 flex-col gap-1", isOff && "opacity-50")}
      >
        <span className="text-[0.6875rem] font-semibold text-muted sm:hidden">
          {caption}
        </span>
        <span
          className={clsx(
            "flex h-9 items-center overflow-hidden rounded-lg border border-separator bg-field-background transition-[border-color,box-shadow] focus-within:ring-2",
            tone === "accent"
              ? "focus-within:border-accent focus-within:ring-accent/20"
              : "focus-within:border-warning focus-within:ring-warning/20",
          )}
        >
          <span
            aria-hidden
            className={clsx(
              "grid h-full w-8 shrink-0 place-items-center border-r border-separator/70 text-sm font-bold",
              tone === "accent"
                ? "bg-surface-secondary/60 text-muted"
                : "bg-warning-soft/60 text-warning",
            )}
          >
            {sign}
          </span>
          <Input.Native
            aria-label={`${label} ${caption}`}
            className="h-full w-full min-w-0 bg-transparent px-2.5 text-sm tabular-nums outline-none placeholder:text-muted/50 disabled:cursor-not-allowed"
            disabled={this.props.isDisabled || isOff}
            inputMode="decimal"
            placeholder={placeholder}
            value={value}
            onChange={(event) => onChange(event.target.value)}
          />
        </span>
      </label>
    );
  }

  private renderRow(row: RangeTableRow) {
    const { headings, text, onChange, onToleranceChange } = this.props;
    const summary = summarizeRange(row.min, row.max, row.tolerance, text);
    const hasLimit = summary !== null;

    return (
      <div
        key={row.key}
        className={clsx(
          "relative grid grid-cols-2 gap-x-3 gap-y-2 px-4 py-3 transition-colors",
          tableColumns,
          hasLimit && "bg-accent-soft/35",
        )}
      >
        {hasLimit ? (
          <span
            aria-hidden
            className="absolute inset-y-2 left-0 w-1 rounded-r-full bg-accent"
          />
        ) : null}
        <div className="col-span-2 flex min-w-0 items-baseline justify-between gap-2 sm:col-span-1 sm:flex-col sm:items-start sm:gap-0.5">
          <span className="text-sm font-bold">{row.label}</span>
          <span
            className={clsx(
              "min-w-0 truncate text-[0.6875rem] font-semibold",
              !summary
                ? "text-muted/70"
                : summary.hasTolerance
                  ? "text-warning"
                  : "text-accent",
            )}
            title={summary?.words}
          >
            {summary ? summary.words : text.none}
          </span>
        </div>
        {this.renderField(headings.min, "≥", row.min, row.label, (min) =>
          onChange(row.key, { min, max: row.max }),
        )}
        {this.renderField(headings.max, "≤", row.max, row.label, (max) =>
          onChange(row.key, { min: row.min, max }),
        )}
        <div
          className="col-span-2 sm:col-span-1"
          title={hasLimit ? headings.tolerance : text.toleranceNeedsLimit}
        >
          {this.renderField(
            headings.tolerance,
            "±",
            row.tolerance,
            row.label,
            (tolerance) => onToleranceChange(row.key, tolerance),
            "warning",
            !hasLimit,
            text.noTolerance,
          )}
        </div>
      </div>
    );
  }

  render() {
    const { headings, rows } = this.props;

    return (
      <div className="overflow-hidden rounded-xl border border-separator/70 bg-surface">
        <div
          aria-hidden
          className={clsx(
            "hidden border-b border-separator/70 bg-surface-secondary/60 px-4 py-2 text-[0.6875rem] font-bold uppercase tracking-wide text-muted",
            tableColumns,
          )}
        >
          <span>{headings.quality}</span>
          <span>{headings.min} (≥)</span>
          <span>{headings.max} (≤)</span>
          <span>{headings.tolerance} (±)</span>
        </div>
        <div className="divide-y divide-separator/60">
          {rows.map((row) => this.renderRow(row))}
        </div>
      </div>
    );
  }
}
