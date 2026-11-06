"use client";

import type {
  CustomerGradeActions,
  CustomerGradeModel,
} from "@/src/core/models/storage/customerGrade.model";
import type {
  StorageLocationModel,
  StorageQualityKey,
} from "@/src/core/models/storage/storageLocation.model";
import type { LanguageMode } from "@/src/lib/navigation";

import { Component } from "react";
import clsx from "clsx";
import {
  BadgeCheck,
  ChevronRight,
  Factory,
  Lightbulb,
  Warehouse,
} from "lucide-react";

import { KpiRow, KpiTile } from "@/src/components/layout/kpiTile";
import { Panel, PanelHeader } from "@/src/components/layout/panel";
import { PageHeader } from "@/src/components/layout/pageHeader";
import { CustomerGradeManager } from "@/src/components/storage/customerGradeManager";
import { LimitPills } from "@/src/components/storage/limitPills";
import { StorageFilterBar } from "@/src/components/storage/storageFilterBar";
import {
  formatStorageNumber,
  StorageLocationModal,
} from "@/src/components/storage/storageLocationModal";
import { Button } from "@/src/components/ui/button";
import { getDictionary } from "@/src/i18n/dictionary";
import {
  type StorageLimitCheck,
  type StorageRecommendation,
} from "@/src/lib/storageRecommendation";
import {
  describeStorageLimit,
  storageGradeKeys,
  storageQualityKeys,
  storageQualityLabels,
  type StorageSearch,
} from "@/src/lib/storageQuality";

type StoragePageViewProps = {
  actions: CustomerGradeActions;
  factories: { value: string; label: string }[];
  grades: CustomerGradeModel[];
  language: LanguageMode;
  locations: StorageLocationModel[];
  /** The locations closest to the limits, when none meets them all. */
  recommendations: StorageRecommendation[];
  search: StorageSearch;
};

type StoragePageViewState = {
  managing: boolean;
  /** The location whose batches are open in a modal. */
  viewing: string | null;
  groupMode: GroupMode;
  /** The group tab shown; null shows every group. */
  activeGroup: string | null;
};

const locationKey = (location: StorageLocationModel) =>
  `${location.plant}|${location.location}`;

/** How the location list is split: not at all, or into tabs per factory or plant. */
type GroupMode = "none" | "factory" | "plant";

type LocationGroup = {
  key: string;
  label: string;
  /** The factory of a plant tab. */
  detail: string | null;
  isApproved: boolean;
  isUnknown: boolean;
  locations: StorageLocationModel[];
  batchCount: number;
};

const groupModes: GroupMode[] = ["none", "factory", "plant"];

export class StoragePageView extends Component<
  StoragePageViewProps,
  StoragePageViewState
> {
  state: StoragePageViewState = {
    managing: false,
    viewing: null,
    groupMode: "none",
    activeGroup: null,
  };

  private factoryLabel = (code: string) =>
    this.props.factories.find((factory) => factory.value === code)?.label ??
    code;

  private format(value: number | null, digits = 2) {
    return formatStorageNumber(value, this.props.language, digits);
  }

  private getText() {
    return getDictionary(this.props.language).pages.storage;
  }

  // %DRC and the qualities limits can be set on once searching by quality;
  // every test otherwise.
  private getColumns(): readonly StorageQualityKey[] {
    return this.props.search.limits.length
      ? ["drc", ...storageGradeKeys]
      : storageQualityKeys;
  }

  private renderKpis() {
    const { locations } = this.props;
    const t = this.getText().kpi;
    const tonUnit = getDictionary(this.props.language).charts.tonUnit;
    let batches = 0;
    let stored = 0;
    let volume = 0;
    let drcWeighted = 0;
    let drcWeight = 0;

    locations.forEach((location) => {
      batches += location.batches.length;
      stored += location.batchCount;
      volume += location.matchVolumeTon;
      if (location.averages.drc !== null) {
        drcWeighted += location.averages.drc * location.matchVolumeTon;
        drcWeight += location.matchVolumeTon;
      }
    });

    return (
      <KpiRow>
        <KpiTile
          label={t.locations}
          unit={t.locationUnit}
          value={locations.length.toLocaleString()}
        />
        <KpiTile
          hint={t.ofTotal(stored.toLocaleString())}
          label={t.withQuality}
          tone="success"
          unit={t.batchUnit}
          value={batches.toLocaleString()}
        />
        <KpiTile
          label={t.volume}
          tone="warning"
          unit={tonUnit}
          value={this.format(volume, 1)}
        />
        <KpiTile
          hint={t.weighted}
          label={t.drc}
          unit="%"
          value={this.format(drcWeight > 0 ? drcWeighted / drcWeight : null)}
        />
      </KpiRow>
    );
  }

  private renderLocation(location: StorageLocationModel) {
    const { language } = this.props;
    const t = this.getText();
    const tonUnit = getDictionary(language).charts.tonUnit;
    const key = locationKey(location);
    const hasBatches = location.batches.length > 0;

    return (
      <li key={key}>
        <Button.Native
          className={clsx(
            "group flex w-full flex-col gap-4 rounded-xl border bg-surface p-4 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent lg:flex-row lg:items-center",
            hasBatches
              ? "border-separator/70 hover:border-accent/60 hover:bg-accent-soft/30"
              : "cursor-default border-dashed border-separator/70 opacity-75",
          )}
          disabled={!hasBatches}
          onClick={() => this.setState({ viewing: key })}
        >
          <span className="flex min-w-0 items-start gap-3 lg:w-80 lg:shrink-0">
            <span
              className={clsx(
                "grid size-10 shrink-0 place-items-center rounded-xl",
                hasBatches
                  ? "bg-accent-soft text-accent"
                  : "bg-surface-secondary text-muted",
              )}
            >
              <Warehouse size={19} />
            </span>
            <span className="flex min-w-0 flex-1 flex-col gap-1.5">
              <span className="min-w-0">
                <span className="block truncate font-bold">
                  {location.plant} · {location.location}
                </span>
                <span className="block truncate text-xs text-muted">
                  {location.name ?? " "}
                </span>
              </span>
              <span className="flex flex-wrap items-center gap-1.5 text-xs">
                {this.state.groupMode !== "factory" ? (
                  <span className="inline-flex items-center gap-1 rounded-md bg-surface-secondary px-1.5 py-0.5 font-medium">
                    <Factory size={12} />
                    {location.factoryCode
                      ? this.factoryLabel(location.factoryCode)
                      : t.unknownFactory}
                  </span>
                ) : null}
                <span
                  className={clsx(
                    "rounded-md px-1.5 py-0.5 font-semibold",
                    hasBatches
                      ? "bg-success-soft text-success"
                      : "bg-surface-secondary text-muted",
                  )}
                >
                  {t.withQuality(
                    location.batches.length.toLocaleString(),
                    location.batchCount.toLocaleString(),
                  )}
                </span>
              </span>
            </span>
          </span>
          {/* The averages a grade is chosen by, so most locations need not be opened. */}
          <span className="grid min-w-0 flex-1 grid-cols-3 gap-2 border-t border-separator/60 pt-3 sm:grid-cols-[1.5fr_repeat(6,minmax(0,1fr))] lg:border-t-0 lg:border-l lg:pt-0 lg:pl-4">
            <span className="min-w-0">
              <span className="block truncate text-xs text-muted">
                {t.volume}
              </span>
              <span className="text-base font-extrabold tabular-nums text-accent">
                {this.format(location.matchVolumeTon, 1)}
              </span>{" "}
              <span className="text-xs font-bold text-muted">{tonUnit}</span>
            </span>
            {(["drc", ...storageGradeKeys] as const).map((quality) => (
              <span key={quality} className="min-w-0">
                <span className="block truncate text-xs text-muted">
                  {storageQualityLabels[quality]}
                </span>
                <span className="text-base font-bold tabular-nums">
                  {this.format(location.averages[quality])}
                </span>
              </span>
            ))}
          </span>
          {hasBatches ? (
            <ChevronRight
              className="hidden shrink-0 text-muted transition-transform group-hover:translate-x-0.5 group-hover:text-accent lg:block"
              size={18}
            />
          ) : null}
        </Button.Native>
      </li>
    );
  }

  /**
   * The tabs of the chosen mode: approved factories first, then the most
   * matching batches, unknown factories last. Locations keep their order.
   */
  private getGroups(mode: Exclude<GroupMode, "none">): LocationGroup[] {
    const { grades, locations, search } = this.props;
    const t = this.getText();
    const approved =
      grades.find((item) => item.id === search.gradeId)?.factoryCodes ?? [];
    const groups = new Map<string, LocationGroup>();

    locations.forEach((location) => {
      const factory = location.factoryCode
        ? this.factoryLabel(location.factoryCode)
        : t.unknownFactory;
      const key =
        mode === "factory" ? (location.factoryCode ?? "") : location.plant;
      const group = groups.get(key) ?? {
        key,
        label: mode === "factory" ? factory : t.group.plant(location.plant),
        detail: mode === "plant" ? factory : null,
        isApproved:
          location.factoryCode !== null &&
          approved.includes(location.factoryCode),
        isUnknown: location.factoryCode === null,
        locations: [],
        batchCount: 0,
      };

      group.locations.push(location);
      group.batchCount += location.batches.length;
      groups.set(key, group);
    });
    const rank = (group: LocationGroup) =>
      group.isApproved ? 0 : group.isUnknown ? 2 : 1;

    return [...groups.values()].sort(
      (first, second) =>
        rank(first) - rank(second) || second.batchCount - first.batchCount,
    );
  }

  private renderModeSwitch() {
    const { groupMode } = this.state;
    const t = this.getText().group;

    return (
      <div className="flex items-center gap-2 text-sm">
        <span className="hidden font-semibold text-muted sm:inline">
          {t.label}
        </span>
        <div
          aria-label={t.label}
          className="inline-flex rounded-lg border border-separator bg-surface-secondary/60 p-0.5"
          role="radiogroup"
        >
          {groupModes.map((mode) => (
            <Button.Native
              key={mode}
              aria-checked={groupMode === mode}
              className={clsx(
                "rounded-md px-3 py-1.5 text-sm font-semibold transition-colors",
                groupMode === mode
                  ? "bg-surface text-accent shadow-sm"
                  : "text-muted hover:text-foreground",
              )}
              role="radio"
              onClick={() =>
                this.setState({ groupMode: mode, activeGroup: null })
              }
            >
              {t.modes[mode]}
            </Button.Native>
          ))}
        </div>
      </div>
    );
  }

  private renderTab(
    key: string | null,
    label: string,
    count: number,
    isActive: boolean,
    group?: LocationGroup,
  ) {
    return (
      <Button.Native
        key={key ?? "__all"}
        aria-selected={isActive}
        className={clsx(
          "inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm font-semibold transition-colors",
          isActive
            ? "border-accent bg-accent-soft text-accent"
            : "border-separator/70 bg-surface text-muted hover:border-accent/60 hover:text-accent",
        )}
        role="tab"
        onClick={() => this.setState({ activeGroup: key })}
      >
        {group?.isApproved ? (
          <BadgeCheck className="text-success" size={14} />
        ) : null}
        <span className="flex flex-col items-start text-left leading-tight">
          <span className={isActive ? undefined : "text-foreground"}>
            {label}
          </span>
          {group?.detail ? (
            <span className="text-[11px] font-medium text-muted">
              {group.detail}
            </span>
          ) : null}
        </span>
        <span className="rounded-md bg-surface-secondary px-1.5 text-xs tabular-nums text-muted">
          {count.toLocaleString()}
        </span>
      </Button.Native>
    );
  }

  // Grouped, the list is split into tabs rather than one heading after
  // another.
  private renderLocations() {
    const { locations } = this.props;
    const { groupMode, activeGroup } = this.state;
    const t = this.getText().group;

    if (groupMode === "none") {
      return (
        <ul className="flex flex-col gap-2">
          {locations.map((location) => this.renderLocation(location))}
        </ul>
      );
    }
    const groups = this.getGroups(groupMode);
    // A tab left without locations by a new search shows them all.
    const active = groups.find((group) => group.key === activeGroup);
    const shown = active ? active.locations : locations;

    return (
      <div className="flex flex-col gap-3">
        <div
          className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1"
          role="tablist"
        >
          {this.renderTab(null, t.all, locations.length, !active)}
          {groups.map((group) =>
            this.renderTab(
              group.key,
              group.label,
              group.locations.length,
              group === active,
              group,
            ),
          )}
        </div>
        {active?.isApproved ? (
          <p className="flex items-center gap-1.5 text-xs font-semibold text-success">
            <BadgeCheck size={14} />
            {t.approved}
          </p>
        ) : null}
        <ul className="flex flex-col gap-2">
          {shown.map((location) => this.renderLocation(location))}
        </ul>
      </div>
    );
  }

  /** One limit of a recommended location: its average and how far off it is. */
  private renderCheck(check: StorageLimitCheck) {
    const t = this.getText().recommend;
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
              "grid size-4 place-items-center rounded-full text-[10px] font-bold text-white",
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

  // Shown when no location meets every limit: the closest ones, ranked by
  // the priorities, with what each would still need adjusting.
  private renderRecommendations() {
    const { recommendations, search } = this.props;
    const t = this.getText();
    const tonUnit = getDictionary(this.props.language).charts.tonUnit;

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
        <ol className="flex flex-col gap-2">
          {recommendations.map((recommendation, index) => {
            const { location, checks, metCount } = recommendation;

            return (
              <li key={locationKey(location)}>
                <Button.Native
                  className="group flex w-full flex-col gap-3 rounded-xl border border-separator/70 bg-surface p-4 text-left transition-colors hover:border-accent/60 hover:bg-accent-soft/30 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                  onClick={() =>
                    this.setState({ viewing: locationKey(location) })
                  }
                >
                  <span className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                    <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-accent-soft text-sm font-extrabold text-accent">
                      {index + 1}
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
                            ? this.factoryLabel(location.factoryCode)
                            : t.unknownFactory}
                        </span>
                        <span>
                          · {this.format(location.matchVolumeTon, 1)} {tonUnit}
                        </span>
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
          })}
        </ol>
      </div>
    );
  }

  // What the locations are narrowed by: the grade, then the limits.
  private renderSearchSummary() {
    const { grades, search } = this.props;
    const t = this.getText();
    const grade = grades.find((item) => item.id === search.gradeId);
    const parts = [
      grade ? `${grade.customer} · ${grade.grade}` : search.customer,
    ].filter(Boolean);

    if (!parts.length && !search.limits.length) return t.allLocations;

    return (
      <span className="mt-1 flex flex-col gap-1.5">
        {parts.length ? <span>{parts.join(" · ")}</span> : null}
        {search.limits.length ? (
          <LimitPills limits={search.limits} none={t.filter.noLimits} />
        ) : null}
      </span>
    );
  }

  render() {
    const { actions, factories, grades, language, locations, search } =
      this.props;
    const t = this.getText();
    const viewing = [
      ...locations,
      ...this.props.recommendations.map((item) => item.location),
    ].find((location) => locationKey(location) === this.state.viewing);
    const isSearching = search.limits.length > 0;

    return (
      <div className="flex w-full min-w-0 flex-col gap-5 py-6">
        <PageHeader language={language} pageKey="storage" />
        {this.renderKpis()}
        <StorageFilterBar
          factories={factories}
          grades={grades}
          language={language}
          search={search}
          onManage={() => this.setState({ managing: true })}
        />
        <Panel>
          <PanelHeader
            actions={locations.length ? this.renderModeSwitch() : undefined}
            description={this.renderSearchSummary()}
            title={t.locations(locations.length.toLocaleString())}
          />
          {locations.length ? (
            this.renderLocations()
          ) : isSearching && this.props.recommendations.length ? (
            this.renderRecommendations()
          ) : (
            <p className="rounded-xl border border-dashed border-separator px-4 py-10 text-center text-sm text-muted">
              {isSearching ? t.noMatch : t.noStock}
            </p>
          )}
        </Panel>
        {viewing ? (
          <StorageLocationModal
            columns={this.getColumns()}
            factoryLabel={this.factoryLabel}
            language={language}
            limits={search.limits}
            location={viewing}
            onClose={() => this.setState({ viewing: null })}
          />
        ) : null}
        {this.state.managing ? (
          <CustomerGradeManager
            actions={actions}
            factories={factories}
            grades={grades}
            language={language}
            onClose={() => this.setState({ managing: false })}
          />
        ) : null}
      </div>
    );
  }
}
