"use client";

import type { StorageQualityKey } from "@/src/core/models/storage/storageLocation.model";

import { Component } from "react";
import clsx from "clsx";

import { Button } from "@/src/components/ui/button";
import {
  storageGradeKeys,
  storageQualityLabels,
} from "@/src/lib/storageQuality";

/** The usual orders of importance, offered as one-click choices. */
const presets: StorageQualityKey[][] = [
  ["p0", "pri", "mv"],
  ["mv", "p0", "pri"],
];

type PriorityPickerProps = {
  label: string;
  hint: string;
  value: StorageQualityKey[];
  isDisabled?: boolean;
  onChange: (value: StorageQualityKey[]) => void;
};

const describe = (keys: StorageQualityKey[]) =>
  keys.map((key) => storageQualityLabels[key]).join(" → ");

// Picks the qualities that matter most, in order: clicking a quality adds it
// as the next most important, clicking it again removes it.
export class PriorityPicker extends Component<PriorityPickerProps> {
  private toggle(key: StorageQualityKey) {
    const { value, onChange } = this.props;

    onChange(
      value.includes(key)
        ? value.filter((item) => item !== key)
        : [...value, key],
    );
  }

  render() {
    const { label, hint, value, isDisabled, onChange } = this.props;

    return (
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          <span className="text-sm font-semibold">{label}</span>
          <span className="text-xs text-muted">{hint}</span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {storageGradeKeys.map((key) => {
            const rank = value.indexOf(key) + 1;

            return (
              <Button.Native
                key={key}
                aria-pressed={rank > 0}
                className={clsx(
                  "inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-sm font-semibold transition-colors disabled:opacity-50",
                  rank
                    ? "border-accent bg-accent-soft text-accent"
                    : "border-separator bg-field-background text-muted hover:border-accent/60 hover:text-accent",
                )}
                disabled={isDisabled}
                onClick={() => this.toggle(key)}
              >
                {rank ? (
                  <span className="grid size-5 place-items-center rounded-full bg-accent text-[11px] font-bold text-accent-foreground">
                    {rank}
                  </span>
                ) : null}
                {storageQualityLabels[key]}
              </Button.Native>
            );
          })}
          <span aria-hidden className="mx-1 h-6 w-px bg-separator" />
          {presets.map((preset) => (
            <Button.Native
              key={preset.join(",")}
              className={clsx(
                "h-9 rounded-lg px-2.5 text-xs font-semibold transition-colors disabled:opacity-50",
                preset.join(",") === value.join(",")
                  ? "bg-surface-secondary text-foreground"
                  : "text-muted hover:bg-surface-secondary hover:text-foreground",
              )}
              disabled={isDisabled}
              onClick={() => onChange(preset)}
            >
              {describe(preset)}
            </Button.Native>
          ))}
        </div>
      </div>
    );
  }
}
