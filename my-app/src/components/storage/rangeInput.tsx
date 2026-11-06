"use client";

import { Component } from "react";
import clsx from "clsx";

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
};

// A minimum and a maximum in one field, split by a dash: filling one side
// makes it "≥" or "≤", both a range.
export class RangeInput extends Component<RangeInputProps> {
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
    const inputClassName =
      "h-full w-full min-w-0 bg-transparent px-3 text-center text-sm tabular-nums outline-none placeholder:text-muted/70 disabled:cursor-not-allowed";

    return (
      <div className="flex min-w-0 flex-col gap-1.5">
        {showLabel ? (
          <span className="text-sm font-semibold">{label}</span>
        ) : null}
        <div
          className={clsx(
            "flex h-10 items-center overflow-hidden rounded-lg border border-separator bg-field-background transition-colors focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/25",
            isDisabled && "opacity-60",
          )}
        >
          <input
            aria-label={`${label} ${minPlaceholder}`}
            className={inputClassName}
            disabled={isDisabled}
            inputMode="decimal"
            placeholder={minPlaceholder}
            value={min}
            onChange={(event) => onChange({ min: event.target.value, max })}
          />
          <span
            aria-hidden
            className="flex h-full shrink-0 items-center border-x border-separator/70 bg-surface-secondary/60 px-2 text-sm font-bold text-muted"
          >
            –
          </span>
          <input
            aria-label={`${label} ${maxPlaceholder}`}
            className={inputClassName}
            disabled={isDisabled}
            inputMode="decimal"
            placeholder={maxPlaceholder}
            value={max}
            onChange={(event) => onChange({ min, max: event.target.value })}
          />
        </div>
      </div>
    );
  }
}
