"use client";

import type { LucideIcon } from "lucide-react";

import { Component } from "react";
import { ToggleButton, ToggleButtonGroup } from "@heroui/react";
import clsx from "clsx";

import { CountChip } from "@/src/components/ui/countChip";

export type SegmentedOption<Id extends string> = {
  id: Id;
  label: string;
  icon?: LucideIcon;
  /** A colour swatch before the label, such as a theme's. */
  swatch?: string;
  /** How many items the choice holds, in a chip after the label. */
  count?: number;
  isDisabled?: boolean;
  /** The tooltip; the label by default. */
  title?: string;
};

type SegmentedSize = "sm" | "md" | "lg";

type SegmentedControlProps<Id extends string> = {
  "aria-label": string;
  options: SegmentedOption<Id>[];
  value: Id;
  onChange: (id: Id) => void;
  /** Only the icons show; the labels become their tooltips. */
  iconOnly?: boolean;
  size?: SegmentedSize;
  /**
   * "solid": the choice filled in the accent (the app's switches);
   * "quiet": a raised light chip, for small switches beside other things.
   */
  tone?: "solid" | "quiet";
  /** Wraps onto more lines when narrow, instead of scrolling. */
  wrap?: boolean;
  className?: string;
};

const heights: Record<SegmentedSize, string> = {
  sm: "h-7 text-xs",
  md: "h-8 text-sm",
  lg: "h-9 text-sm",
};
const iconWidths: Record<SegmentedSize, string> = {
  sm: "w-7",
  md: "w-8",
  lg: "w-9",
};
const iconSizes: Record<SegmentedSize, number> = { sm: 14, md: 15, lg: 16 };

/**
 * A row of joined buttons with one on, for picking one of a few choices
 * (a mode, a format, a style, a group): HeroUI's toggle button group in the
 * app's look. Every switch of this kind in the app is this one.
 */
export class SegmentedControl<Id extends string> extends Component<
  SegmentedControlProps<Id>
> {
  private handleSelectionChange = (keys: Set<unknown>) => {
    const [key] = keys;

    if (key !== undefined) this.props.onChange(String(key) as Id);
  };

  private buttonClassName(isOn: boolean) {
    const { iconOnly, size = "md", tone = "solid" } = this.props;

    return clsx(
      // HeroUI's toggle button, coloured through its own variables.
      "min-w-0 shrink-0 gap-1.5 font-bold [--toggle-button-bg:transparent]",
      heights[size],
      iconOnly ? clsx(iconWidths[size], "px-0") : "px-3",
      tone === "solid"
        ? clsx(
            "rounded-lg [--toggle-button-bg-selected:var(--accent)] [--toggle-button-bg-selected-hover:var(--accent-hover)] [--toggle-button-bg-selected-pressed:var(--accent-hover)] [--toggle-button-fg-selected:var(--accent-foreground)]",
            isOn
              ? "shadow-sm"
              : "text-muted [--toggle-button-bg-hover:var(--accent-soft)] [--toggle-button-bg-pressed:var(--accent-soft)] hover:text-accent",
          )
        : clsx(
            "rounded-md [--toggle-button-bg-selected:var(--surface)] [--toggle-button-bg-selected-hover:var(--surface)] [--toggle-button-bg-selected-pressed:var(--surface)] [--toggle-button-fg-selected:var(--accent)]",
            isOn
              ? "shadow-sm"
              : "text-muted [--toggle-button-bg-hover:transparent] [--toggle-button-bg-pressed:transparent] hover:text-foreground",
          ),
    );
  }

  render() {
    const {
      className,
      iconOnly,
      options,
      size = "md",
      tone = "solid",
      value,
      wrap,
    } = this.props;

    return (
      <ToggleButtonGroup
        disallowEmptySelection
        isDetached
        aria-label={this.props["aria-label"]}
        className={clsx(
          "max-w-full shrink-0 justify-start border border-separator",
          wrap ? "flex-wrap" : "overflow-x-auto",
          tone === "solid"
            ? "gap-0.5 rounded-xl bg-surface-secondary p-1"
            : "gap-0 rounded-lg bg-surface-secondary/60 p-0.5",
          className,
        )}
        selectedKeys={new Set([value])}
        selectionMode="single"
        onSelectionChange={this.handleSelectionChange}
      >
        {options.map(
          ({ count, icon: Icon, id, isDisabled, label, swatch, title }) => {
            const isOn = id === value;

            return (
              <ToggleButton
                key={id}
                aria-label={iconOnly ? label : undefined}
                className={this.buttonClassName(isOn)}
                id={id}
                isDisabled={isDisabled}
                variant="ghost"
              >
                {/* The tooltip sits on a wrapper: the button's own props
                    are HeroUI's. */}
                <span
                  className="inline-flex items-center gap-1.5"
                  title={title ?? label}
                >
                  {swatch ? (
                    <span
                      aria-hidden
                      className="size-3.5 shrink-0 rounded-full border border-white/70 shadow-sm"
                      style={{ background: swatch }}
                    />
                  ) : null}
                  {Icon ? (
                    <Icon
                      aria-hidden
                      size={iconSizes[size]}
                      strokeWidth={2.3}
                    />
                  ) : null}
                  {iconOnly ? null : label}
                  {count !== undefined && !iconOnly ? (
                    <CountChip
                      count={count}
                      onAccent={isOn && tone === "solid"}
                    />
                  ) : null}
                </span>
              </ToggleButton>
            );
          },
        )}
      </ToggleButtonGroup>
    );
  }
}
