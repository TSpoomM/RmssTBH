"use client";

import { Component } from "react";
import { Chip } from "@heroui/react";
import clsx from "clsx";

type CountChipProps = {
  count: number;
  /** On a filled accent background (a chosen tab or switch). */
  onAccent?: boolean;
  className?: string;
};

/**
 * How many items a tab, switch or group holds: HeroUI's chip, small and
 * quiet beside its label. Every count badge in the app is this one.
 */
export class CountChip extends Component<CountChipProps> {
  render() {
    const { className, count, onAccent } = this.props;

    return (
      <Chip
        className={clsx(
          "min-w-5 justify-center tabular-nums",
          onAccent && "bg-white/20 text-current",
          className,
        )}
        color="default"
        size="sm"
        variant="soft"
      >
        {count.toLocaleString()}
      </Chip>
    );
  }
}
