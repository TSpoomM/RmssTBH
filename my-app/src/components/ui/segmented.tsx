"use client";

import type { LucideIcon } from "lucide-react";

import { Component } from "react";
import clsx from "clsx";

export type SegmentedOption<Id extends string> = {
  id: Id;
  label: string;
  icon?: LucideIcon;
  /** A colour swatch before the label, such as a theme's. */
  swatch?: string;
};

type SegmentedControlProps<Id extends string> = {
  "aria-label": string;
  options: SegmentedOption<Id>[];
  value: Id;
  onChange: (id: Id) => void;
  /** Only the icons show; the labels become their tooltips. */
  iconOnly?: boolean;
  size?: "sm" | "md";
  className?: string;
};

/**
 * A row of joined buttons with one on, for picking one of a few choices
 * (a mode, a format, a style), in the look of the app's other switches.
 */
export class SegmentedControl<Id extends string> extends Component<
  SegmentedControlProps<Id>
> {
  render() {
    const {
      className,
      iconOnly,
      onChange,
      options,
      size = "md",
      value,
    } = this.props;

    return (
      <div
        aria-label={this.props["aria-label"]}
        className={clsx(
          "inline-flex max-w-full shrink-0 overflow-x-auto rounded-xl border border-separator bg-surface-secondary p-1",
          className,
        )}
        role="group"
      >
        {options.map(({ id, label, icon: Icon, swatch }) => {
          const isOn = id === value;

          return (
            <button
              key={id}
              aria-label={iconOnly ? label : undefined}
              aria-pressed={isOn}
              className={clsx(
                "inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg font-bold transition-colors",
                size === "sm" ? "h-7 text-xs" : "h-8 text-sm",
                iconOnly ? (size === "sm" ? "w-7" : "w-8") : "px-3",
                isOn
                  ? "bg-accent text-accent-foreground shadow-sm"
                  : "text-muted hover:bg-accent-soft hover:text-accent",
              )}
              title={label}
              type="button"
              onClick={() => onChange(id)}
            >
              {swatch ? (
                <span
                  aria-hidden
                  className="size-3.5 shrink-0 rounded-full border border-white/70 shadow-sm"
                  style={{ background: swatch }}
                />
              ) : null}
              {Icon ? <Icon size={size === "sm" ? 14 : 15} /> : null}
              {iconOnly ? null : label}
            </button>
          );
        })}
      </div>
    );
  }
}
