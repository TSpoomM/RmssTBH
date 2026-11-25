"use client";

import type { CustomerGradeModel } from "@/src/core/models/storage";
import type { LanguageMode } from "@/src/lib/navigation";

import { Component } from "react";
import clsx from "clsx";
import { ChevronRight, Factory, Lightbulb } from "lucide-react";

import {
  LocationMarkers,
  StorageTab,
} from "@/src/components/pages/storage/locationList";
import { formatStorageNumber } from "@/src/components/pages/storage/locationModal";
import { Button } from "@/src/components/ui/button";
import { locationKey } from "@/src/core/domain/storage/locations";
import {
  describeStorageLimit,
  storageQualityLabels,
  type StorageSearch,
} from "@/src/core/domain/storage/quality";
import {
  recommendStorage,
  type StorageLimitCheck,
  type StorageRecommendation,
} from "@/src/core/domain/storage/recommendation";
import { getDictionary } from "@/src/i18n/dictionary";

type StorageRecommendationsProps = {
  language: LanguageMode;
  // The suggestions of the kinds of rubber shown.
  recommendations: StorageRecommendation[];
  search: StorageSearch;
  grades: CustomerGradeModel[];
  // The factory tab shown; null (or a factory without suggestions) is all.
  /** The factories shown (by code); empty shows every one. */
  activeGroups: string[];
  factoryLabel: (code: string) => string;
  /** Turns a factory on or off; null shows every factory again. */
  onToggleGroup: (group: string | null) => void;
  onOpen: (key: string) => void;
};

/**
 * Shown when no location meets every limit: the closest ones, ranked by the
 * priorities, with what each would still need adjusting; all together or by
 * factory.
 */
export class StorageRecommendations extends Component<StorageRecommendationsProps> {
  private format(value: number | null, digits = 2) {
    return formatStorageNumber(value, this.props.language, digits);
  }

  /** One limit of a recommended location: its average and how far off it is. */
  private renderCheck(check: StorageLimitCheck) {
    const t = getDictionary(this.props.language).pages.storage.recommend;
    const isMet = check.status === "met";

    return (
      <span
        key={check.key}
        className={clsx(
          "inline-flex items-center gap-1.5 rounded-lg border px-2 py-1 text-xs tabular-nums",
          isMet
            ? "border-success/30 bg-success-soft/50 text-success"
            : "border-danger/30 bg-danger-soft/40 text-danger",
        )}
      >
        {check.priority ? (
          <span
            className={clsx(
              "grid size-4 place-items-center rounded-full text-[0.5556rem] font-bold text-white",
              isMet ? "bg-success" : "bg-danger",
            )}
            title={t.priority(check.priority)}
          >
            {check.priority}
          </span>
        ) : null}
        <span className="font-bold">{storageQualityLabels[check.key]}</span>
        <span className="text-foreground">
          {check.value === null ? t.noData : this.format(check.value)}
        </span>
        <span className="font-semibold">
          {isMet
            ? `✓ ${describeStorageLimit(this.props.search.limits, check.key)}`
            : check.status === "low"
              ? t.low(this.format(check.gap))
              : check.status === "high"
                ? t.high(this.format(check.gap))
                : ""}
        </span>
      </span>
    );
  }

  private renderRecommendation(
    recommendation: StorageRecommendation,
    rank: number,
  ) {
    const { language } = this.props;
    const { location, checks, metCount } = recommendation;
    const t = getDictionary(language).pages.storage;
    const tonUnit = getDictionary(language).charts.tonUnit;

    return (
      <li key={locationKey(location)}>
        <Button.Native
          className="group flex w-full flex-col gap-3 rounded-xl border border-separator/70 bg-surface p-4 text-left transition-colors hover:border-accent/60 hover:bg-accent-soft/30 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          onClick={() => this.props.onOpen(locationKey(location))}
        >
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
            <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-accent-soft text-sm font-extrabold text-accent">
              {rank}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate font-bold">
                {location.plant} · {location.location}
                {location.name ? (
                  <span className="font-normal text-muted">
                    {" "}
                    — {location.name}
                  </span>
                ) : null}
              </span>
              <span className="flex flex-wrap items-center gap-x-2 text-xs text-muted">
                <span className="inline-flex items-center gap-1">
                  <Factory size={12} />
                  {location.factoryCode
                    ? this.props.factoryLabel(location.factoryCode)
                    : t.unknownFactory}
                </span>
                <span>
                  · {this.format(location.matchVolumeTon, 0)} {tonUnit}
                </span>
                <LocationMarkers language={language} location={location} />
              </span>
            </span>
            <span
              className={clsx(
                "rounded-md px-2 py-0.5 text-xs font-bold",
                metCount === checks.length
                  ? "bg-success-soft text-success"
                  : "bg-surface-secondary text-foreground",
              )}
            >
              {t.recommend.met(metCount, checks.length)}
            </span>
            <ChevronRight
              className="hidden shrink-0 text-muted transition-transform group-hover:translate-x-0.5 group-hover:text-accent sm:block"
              size={18}
            />
          </span>
          <span className="flex flex-wrap gap-1.5">
            {checks.map((check) => this.renderCheck(check))}
          </span>
        </Button.Native>
      </li>
    );
  }

  render() {
    const { activeGroups, factoryLabel, recommendations, search } = this.props;
    const t = getDictionary(this.props.language).pages.storage;
    // Every suggestion ranked together, whichever factory it is in.
    const ranked = recommendStorage(
      recommendations.map(({ location }) => location),
      search.limits,
      search.priorities,
      recommendations.length,
    );
    const approved =
      this.props.grades.find((grade) => grade.id === search.gradeId)
        ?.factoryCodes ?? [];
    // By factory: the approving factories in their order (each with its own
    // top locations, even none), or else the factories suggested.
    const groups = (
      approved.length
        ? approved
        : [
            ...new Set(
              recommendations.map(({ location }) => location.factoryCode ?? ""),
            ),
          ]
    ).map((code) => ({
      key: code,
      label: code ? factoryLabel(code) : t.unknownFactory,
      items: recommendations.filter(
        ({ location }) => (location.factoryCode ?? "") === code,
      ),
    }));
    // One factory: its own top locations; several: the overall ranking of
    // theirs.
    const active = groups.filter((group) => activeGroups.includes(group.key));
    const activeKeys = new Set(active.map((group) => group.key));
    const shown =
      active.length === 1
        ? active[0].items
        : active.length
          ? ranked.filter(({ location }) =>
              activeKeys.has(location.factoryCode ?? ""),
            )
          : ranked;

    return (
      <div className="flex flex-col gap-3">
        <div className="flex items-start gap-2.5 rounded-xl border border-warning/30 bg-warning-soft/40 px-4 py-3 text-sm">
          <Lightbulb className="mt-0.5 shrink-0 text-warning" size={18} />
          <span>
            <span className="block font-semibold">{t.recommend.title}</span>
            <span className="text-muted">
              {search.priorities.length
                ? t.recommend.hint(
                    search.priorities
                      .map((key) => storageQualityLabels[key])
                      .join(" → "),
                  )
                : t.recommend.hintNoPriority}
            </span>
          </span>
        </div>
        <div className="-mx-1 flex items-center gap-2 overflow-x-auto px-1 pb-1">
          <StorageTab
            count={ranked.length}
            isActive={!active.length}
            label={t.group.all}
            onSelect={() => this.props.onToggleGroup(null)}
          />
          {groups.map((group) => (
            <StorageTab
              key={group.key}
              isToggle
              count={group.items.length}
              isActive={activeKeys.has(group.key)}
              label={group.label}
              onSelect={() => this.props.onToggleGroup(group.key)}
            />
          ))}
          {groups.length > 1 ? (
            <span className="shrink-0 pl-1 text-xs whitespace-nowrap text-muted">
              {active.length > 1
                ? t.group.selected(active.length)
                : t.group.multiHint}
            </span>
          ) : null}
        </div>
        {active.length ? (
          <p className="text-xs font-semibold text-muted">
            {t.recommend.top(shown.length)}
          </p>
        ) : null}
        {shown.length ? (
          <ol className="flex flex-col gap-2">
            {shown.map((recommendation, index) =>
              this.renderRecommendation(recommendation, index + 1),
            )}
          </ol>
        ) : (
          <p className="rounded-xl border border-dashed border-separator px-4 py-4 text-center text-sm text-muted">
            {t.recommend.noneInFactory}
          </p>
        )}
      </div>
    );
  }
}
