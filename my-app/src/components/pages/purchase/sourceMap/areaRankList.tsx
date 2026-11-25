"use client";

import type { ReactNode, Ref } from "react";

import { Component } from "react";
import clsx from "clsx";

import { integerFormatter, percentFormatter } from "@/src/lib/formatters";
import { Button } from "@/src/components/ui/button";

/** One row of a ranked list: an area (or rubber type) and its volume. */
export type AreaRankItem = {
  key: string;
  name: ReactNode;
  // A second line under the name (where the area is, or a warning).
  detail?: ReactNode;
  totalVolumeTon: number;
  isSelected?: boolean;
  // Picks the row; rows without it only show.
  onSelect?: () => void;
};

type AreaRankListProps = {
  items: AreaRankItem[];
  // The volume each row's share is of.
  total: number;
  // The volume the bars are scaled to (the largest row's).
  largest: number;
  tonUnit: string;
  // The first row's rank badge is highlighted, like the selected row's.
  highlightFirst?: boolean;
  // Rows that cannot be picked are shaded every other row.
  stripeStatic?: boolean;
  // Every bar in full colour (parts of an area), rather than only the
  // selected one (areas to pick from).
  solidBars?: boolean;
  listRef?: Ref<HTMLOListElement>;
  // Shown after the rows (a "show more" button).
  footer?: ReactNode;
};

const percent = (part: number, of: number) =>
  percentFormatter.format(of > 0 ? (part / of) * 100 : 0);

/**
 * A list of areas, largest first: each with its rank, its share of `total`
 * and a bar against the largest. Picking a row selects it; the selected row
 * is marked for screen readers and for scrolling into view. On wide screens
 * the list fills the height left in its column and scrolls within it.
 */
export class AreaRankList extends Component<AreaRankListProps> {
  private renderContent(item: AreaRankItem, index: number) {
    const { highlightFirst, largest, solidBars, tonUnit, total } = this.props;
    const isMarked = item.isSelected || (highlightFirst && index === 0);

    return (
      <>
        <span className="flex min-w-0 items-start gap-2.5">
          <span
            className={clsx(
              "grid size-6 shrink-0 place-items-center rounded-md text-xs font-bold tabular-nums",
              isMarked
                ? "bg-accent text-accent-foreground"
                : "bg-surface-secondary text-muted",
            )}
          >
            {index + 1}
          </span>
          <span className="min-w-0 flex-1">
            <span
              className={clsx(
                "line-clamp-2 text-sm leading-snug font-semibold break-words",
                item.isSelected ? "text-accent" : "text-foreground",
              )}
            >
              {item.name}
            </span>
            {item.detail ? (
              <span className="flex min-w-0 flex-wrap items-center gap-x-2 text-xs text-muted">
                {item.detail}
              </span>
            ) : null}
          </span>
          <span className="shrink-0 text-sm font-bold tabular-nums">
            {percent(item.totalVolumeTon, total)}%
          </span>
        </span>
        <span className="flex items-center gap-2.5 pl-8.5">
          <span
            className={clsx(
              "h-1.5 flex-1 overflow-hidden rounded-full",
              solidBars ? "bg-surface-tertiary" : "bg-surface-secondary",
            )}
          >
            <span
              className={clsx(
                "block h-full rounded-full",
                solidBars || item.isSelected ? "bg-accent" : "bg-accent/45",
              )}
              style={{
                width: `${largest > 0 ? (item.totalVolumeTon / largest) * 100 : 0}%`,
              }}
            />
          </span>
          <span className="w-24 shrink-0 text-right text-xs tabular-nums text-muted">
            {integerFormatter.format(item.totalVolumeTon)} {tonUnit}
          </span>
        </span>
      </>
    );
  }

  render() {
    const { footer, items, listRef, stripeStatic } = this.props;

    return (
      <ol
        ref={listRef}
        className="-mx-1 flex max-h-[23.3333rem] min-w-0 flex-col gap-1 overflow-y-auto px-1 xl:max-h-none xl:min-h-0 xl:flex-1"
      >
        {items.map((item, index) => (
          <li key={item.key}>
            {item.onSelect ? (
              <Button.Native
                aria-current={item.isSelected ? "true" : undefined}
                className={clsx(
                  "flex w-full min-w-0 flex-col gap-1.5 rounded-xl border px-3 py-2 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent",
                  item.isSelected
                    ? "border-accent bg-accent-soft"
                    : "border-transparent hover:border-separator hover:bg-surface-secondary",
                )}
                type="button"
                onClick={item.onSelect}
              >
                {this.renderContent(item, index)}
              </Button.Native>
            ) : (
              <div
                className={clsx(
                  "flex min-w-0 flex-col gap-1.5 rounded-xl border border-transparent px-3 py-2",
                  stripeStatic && index % 2 === 0 && "bg-surface-secondary/50",
                )}
              >
                {this.renderContent(item, index)}
              </div>
            )}
          </li>
        ))}
        {footer ? <li>{footer}</li> : null}
      </ol>
    );
  }
}
