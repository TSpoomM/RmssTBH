"use client";

import type { EntitySummary } from "@/src/core/domain/drc";
import type { LanguageMode } from "@/src/lib/navigation";

import { Component } from "react";
import clsx from "clsx";

import { drcToneClass } from "@/src/components/pages/drc/format";
import { MaterialLabel } from "@/src/components/ui/materialLabel";
import { getDictionary } from "@/src/i18n/dictionary";
import { integerFormatter, percentFormatter } from "@/src/lib/formatters";
import { Button } from "@/src/components/ui/button";

type DrcEntityListProps = {
  language: LanguageMode;
  label: string;
  entities: EntitySummary[];
  selected: EntitySummary;
  overallDrc: number | null;
  onSelect: (name: string) => void;
};

/**
 * Each entity with its %DRC; the bars show its volume relative to the
 * largest one. Kept in view beside the taller detail while it scrolls.
 */
export class DrcEntityList extends Component<DrcEntityListProps> {
  render() {
    const { entities, language, overallDrc, selected } = this.props;
    const tonUnit = getDictionary(language).charts.tonUnit;
    const largest = Math.max(
      ...entities.map((entity) => entity.totalVolumeTon),
      0,
    );

    return (
      <ul
        aria-label={this.props.label}
        className="-mx-1 flex max-h-96 min-w-0 flex-col gap-1 overflow-y-auto px-1 lg:sticky lg:top-4 lg:max-h-[calc(100vh-8rem)] lg:self-start"
      >
        {entities.map((entity, index) => {
          const isSelected = entity === selected;

          return (
            <li key={entity.name}>
              <Button.Native
                aria-current={isSelected ? "true" : undefined}
                className={clsx(
                  "flex w-full flex-col gap-1.5 rounded-xl border px-3 py-2.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent",
                  isSelected
                    ? "border-accent bg-accent-soft"
                    : "border-transparent hover:border-separator hover:bg-surface-secondary",
                )}
                type="button"
                onClick={() => this.props.onSelect(entity.name)}
              >
                <span className="flex min-w-0 items-start gap-2.5">
                  <span
                    className={clsx(
                      "grid size-6 shrink-0 place-items-center rounded-md text-xs font-bold tabular-nums",
                      isSelected
                        ? "bg-accent text-accent-foreground"
                        : "bg-surface-secondary text-muted",
                    )}
                  >
                    {index + 1}
                  </span>
                  <span
                    className={clsx(
                      "line-clamp-2 min-w-0 flex-1 text-sm leading-snug font-semibold break-words",
                      isSelected ? "text-accent" : "text-foreground",
                    )}
                    title={entity.name}
                  >
                    <MaterialLabel name={entity.name} />
                  </span>
                  <span
                    className={clsx(
                      "shrink-0 text-sm font-bold tabular-nums",
                      drcToneClass(entity.averageDrc, overallDrc),
                    )}
                  >
                    {percentFormatter.format(entity.averageDrc)}%
                  </span>
                </span>
                <span className="flex items-center gap-2.5 pl-8.5">
                  <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-secondary">
                    <span
                      className={clsx(
                        "block h-full rounded-full",
                        isSelected ? "bg-accent" : "bg-accent/45",
                      )}
                      style={{
                        width: `${largest > 0 ? (entity.totalVolumeTon / largest) * 100 : 0}%`,
                      }}
                    />
                  </span>
                  <span className="w-24 shrink-0 text-right text-xs tabular-nums text-muted">
                    {integerFormatter.format(entity.totalVolumeTon)} {tonUnit}
                  </span>
                </span>
              </Button.Native>
            </li>
          );
        })}
      </ul>
    );
  }
}
