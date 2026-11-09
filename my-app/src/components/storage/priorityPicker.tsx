"use client";

import type { StorageQualityKey } from "@/src/core/models/storage/storageLocation.model";

import { Component, Fragment } from "react";
import clsx from "clsx";
import {
  Check,
  ChevronRight,
  ListOrdered,
  Plus,
  RotateCcw,
  X,
} from "lucide-react";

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
  presetsLabel: string;
  clearLabel: string;
  value: StorageQualityKey[];
  isDisabled?: boolean;
  onChange: (value: StorageQualityKey[]) => void;
};

const describe = (keys: StorageQualityKey[]) =>
  keys.map((key) => storageQualityLabels[key]).join(" → ");

// Picks the qualities that matter most, in order: the chosen ones lead, in
// rank order and joined by arrows; clicking one removes it, clicking one of
// the rest adds it as the next most important.
export class PriorityPicker extends Component<PriorityPickerProps> {
  private toggle(key: StorageQualityKey) {
    const { value, onChange } = this.props;

    onChange(
      value.includes(key)
        ? value.filter((item) => item !== key)
        : [...value, key],
    );
  }

  private renderChosen() {
    const { value, isDisabled } = this.props;

    return value.map((key, index) => (
      <Fragment key={key}>
        {index ? (
          <ChevronRight
            aria-hidden
            className="shrink-0 text-accent/50"
            size={16}
          />
        ) : null}
        <Button.Native
          aria-pressed
          className="group/chip inline-flex h-9 items-center gap-2 rounded-full border border-accent/50 bg-accent-soft py-1 pr-3 pl-1 text-sm font-bold text-accent shadow-sm transition-colors hover:border-danger/50 hover:bg-danger-soft/60 hover:text-danger disabled:opacity-50"
          disabled={isDisabled}
          onClick={() => this.toggle(key)}
        >
          <span className="grid size-7 place-items-center rounded-full bg-accent text-xs font-extrabold text-accent-foreground transition-colors group-hover/chip:bg-danger">
            {index + 1}
          </span>
          {storageQualityLabels[key]}
          <X
            aria-hidden
            className="-ml-0.5 opacity-40 transition-opacity group-hover/chip:opacity-100"
            size={13}
          />
        </Button.Native>
      </Fragment>
    ));
  }

  private renderRest() {
    const { value, isDisabled } = this.props;

    return storageGradeKeys
      .filter((key) => !value.includes(key))
      .map((key) => (
        <Button.Native
          key={key}
          aria-pressed={false}
          className="inline-flex h-9 items-center gap-1 rounded-full border border-dashed border-separator bg-field-background px-3 text-sm font-semibold text-muted transition-colors hover:border-accent/60 hover:text-accent disabled:opacity-50"
          disabled={isDisabled}
          onClick={() => this.toggle(key)}
        >
          <Plus aria-hidden size={13} />
          {storageQualityLabels[key]}
        </Button.Native>
      ));
  }

  private renderPresets() {
    const { presetsLabel, clearLabel, value, isDisabled, onChange } =
      this.props;

    return (
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-semibold whitespace-nowrap text-muted">
          {presetsLabel}
        </span>
        {/* The chosen order is filled in solid with a check, the other
            plain, so which one is in use shows at a glance. */}
        <div className="flex flex-wrap items-center gap-1.5">
          {presets.map((preset) => {
            const isActive = preset.join(",") === value.join(",");

            return (
              <Button.Native
                key={preset.join(",")}
                aria-pressed={isActive}
                className={clsx(
                  "inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-bold whitespace-nowrap transition-colors disabled:opacity-50",
                  isActive
                    ? "border-accent bg-accent text-accent-foreground shadow-sm"
                    : "border-separator bg-surface text-muted hover:border-accent/60 hover:text-accent",
                )}
                disabled={isDisabled}
                onClick={() => onChange(preset)}
              >
                {isActive ? <Check aria-hidden size={13} /> : null}
                {describe(preset)}
              </Button.Native>
            );
          })}
        </div>
        {value.length ? (
          <Button.Native
            aria-label={clearLabel}
            className="grid size-7 place-items-center rounded-lg text-muted transition-colors hover:bg-surface-secondary hover:text-foreground disabled:opacity-50"
            disabled={isDisabled}
            title={clearLabel}
            onClick={() => onChange([])}
          >
            <RotateCcw size={14} />
          </Button.Native>
        ) : null}
      </div>
    );
  }

  render() {
    const { label, hint, value } = this.props;

    return (
      // Laid out by its own width: in the narrow manager form the presets go
      // under the qualities instead of squeezing them onto two lines.
      <div className="@container flex flex-col gap-3">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          <h4 className="flex items-center gap-2 text-sm font-bold">
            <ListOrdered className="text-accent" size={16} />
            {label}
          </h4>
          <span className="text-xs text-muted">{hint}</span>
        </div>
        <div className="flex flex-col gap-3 @5xl:flex-row @5xl:items-center @5xl:justify-between">
          <div className="flex flex-wrap items-center gap-1.5">
            {this.renderChosen()}
            {value.length && value.length < storageGradeKeys.length ? (
              <span aria-hidden className="mx-1.5 h-6 w-px bg-separator" />
            ) : null}
            {this.renderRest()}
          </div>
          {this.renderPresets()}
        </div>
      </div>
    );
  }
}
