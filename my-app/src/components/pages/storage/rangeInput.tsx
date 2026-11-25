"use client";

import { Component } from "react";
import clsx from "clsx";

import { Input } from "@/src/components/ui/input";

type RangeInputProps = {
  label: string;
  min: string;
  max: string;
  minPlaceholder: string;
  maxPlaceholder: string;
  isDisabled?: boolean;
  /** Visible label above the field; otherwise only read by screen readers. */
  showLabel?: boolean;
  onChange: (range: { min: string; max: string }) => void;
  /**
   * How far a value may miss the range and still be accepted; shown as its
   * own line when `onToleranceChange` is given.
   */
  tolerance?: string;
  toleranceLabel?: string;
  onToleranceChange?: (tolerance: string) => void;
  /** The words of the card's summary and empty states. */
  text?: RangeInputText;
};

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

const defaultText: RangeInputText = {
  none: "",
  passes: (range) => range,
  toleranceNeedsLimit: "",
  noTolerance: "0",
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

/**
 * One quality's limits as a small card: its name and what passes, a
 * minimum ("≥") and a maximum ("≤") side by side, and below them how far a
 * value may miss them (±), which waits until a limit is set.
 */
export class RangeInput extends Component<RangeInputProps> {
  // What passes, in words: "≥ 67 (70 − 3)", "68 – 82", or none.
  private describe() {
    const min = numberOf(this.props.min);
    const max = numberOf(this.props.max);
    const tolerance = numberOf(this.props.tolerance) ?? 0;
    const text = this.props.text ?? defaultText;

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
  }

  private renderBound(
    sign: string,
    caption: string,
    value: string,
    onChange: (value: string) => void,
  ) {
    const { isDisabled, label } = this.props;

    return (
      <label className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="text-[0.6111rem] font-semibold text-muted">
          {caption}
        </span>
        <span className="flex h-9 items-center overflow-hidden rounded-lg border border-separator bg-field-background transition-colors focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/25">
          <span
            aria-hidden
            className="grid h-full w-8 shrink-0 place-items-center border-r border-separator/70 bg-surface-secondary/60 text-sm font-bold text-muted"
          >
            {sign}
          </span>
          <Input.Native
            aria-label={`${label} ${caption}`}
            className="h-full w-full min-w-0 bg-transparent px-2.5 text-sm tabular-nums outline-none placeholder:text-muted/60 disabled:cursor-not-allowed"
            disabled={isDisabled}
            inputMode="decimal"
            placeholder="—"
            value={value}
            onChange={(event) => onChange(event.target.value)}
          />
        </span>
      </label>
    );
  }

  private renderTolerance(hasLimit: boolean) {
    const { isDisabled, label, toleranceLabel } = this.props;
    const text = this.props.text ?? defaultText;
    const isOff = !hasLimit;

    return (
      <label
        className={clsx(
          "flex items-center gap-2 text-xs",
          isOff && "opacity-50",
        )}
        title={isOff ? text.toleranceNeedsLimit : toleranceLabel}
      >
        <span className="grid size-6 shrink-0 place-items-center rounded-md bg-warning-soft font-bold text-warning">
          ±
        </span>
        <span className="min-w-0 flex-1 truncate font-semibold text-muted">
          {toleranceLabel}
        </span>
        <Input.Native
          aria-label={`${label} ${toleranceLabel ?? "±"}`}
          className="h-7 w-16 shrink-0 rounded-md border border-separator bg-field-background px-2 text-right text-sm tabular-nums outline-none placeholder:text-muted/60 focus:border-warning focus:ring-2 focus:ring-warning/25 disabled:cursor-not-allowed"
          disabled={isDisabled || isOff}
          inputMode="decimal"
          placeholder={text.noTolerance}
          value={this.props.tolerance ?? ""}
          onChange={(event) =>
            this.props.onToleranceChange?.(event.target.value)
          }
        />
      </label>
    );
  }

  render() {
    const {
      label,
      min,
      max,
      minPlaceholder,
      maxPlaceholder,
      isDisabled,
      showLabel = true,
      onChange,
    } = this.props;
    const text = this.props.text ?? defaultText;
    const summary = this.describe();
    const hasLimit = summary !== null;

    return (
      <div
        className={clsx(
          "flex min-w-0 flex-col gap-2.5 rounded-xl border bg-surface p-3 transition-colors",
          hasLimit ? "border-accent/45 shadow-sm" : "border-separator/70",
          isDisabled && "opacity-60",
        )}
      >
        <div className="flex min-w-0 items-baseline justify-between gap-2">
          {showLabel ? (
            <span className="text-sm font-bold">{label}</span>
          ) : (
            <span />
          )}
          <span
            className={clsx(
              "min-w-0 truncate text-right text-[0.6111rem] font-semibold",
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
        <div className="flex gap-2">
          {this.renderBound("≥", minPlaceholder, min, (value) =>
            onChange({ min: value, max }),
          )}
          {this.renderBound("≤", maxPlaceholder, max, (value) =>
            onChange({ min, max: value }),
          )}
        </div>
        {this.props.onToleranceChange ? this.renderTolerance(hasLimit) : null}
      </div>
    );
  }
}
