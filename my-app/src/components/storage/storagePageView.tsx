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
  ArrowDown,
  ArrowUp,
  ChevronRight,
  ChevronsUpDown,
  Factory,
  Lightbulb,
  Lock,
  Warehouse,
} from "lucide-react";

import { KpiRow, KpiTile } from "@/src/components/layout/kpiTile";
import { Panel, PanelHeader } from "@/src/components/layout/panel";
import { PageHeader } from "@/src/components/layout/pageHeader";
import { CustomerGradeManager } from "@/src/components/storage/customerGradeManager";
import { LimitPills } from "@/src/components/storage/limitPills";
import { StorageFilterBar } from "@/src/components/storage/storageFilterBar";
import {
  describeSystemLocations,
  formatStorageNumber,
  StorageLocationModal,
} from "@/src/components/storage/storageLocationModal";
import { Button } from "@/src/components/ui/button";
import { Select } from "@/src/components/ui/select";
import { getDictionary } from "@/src/i18n/dictionary";
import {
  getMaterialLabelParts,
  type MaterialMarker,
} from "@/src/lib/materialLabel";
import {
  recommendStorage,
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
  /** The kinds of rubber shown; empty shows every kind. */
  rubberTypes: RubberType[];
  /** The column the list is sorted by; null keeps the server's order. */
  sort: { key: SortKey; direction: "asc" | "desc" } | null;
};

/** The averages shown on each location, in column order. */
const qualityColumns = ["drc", ...storageGradeKeys] as const;

type SortKey = "location" | "volume" | (typeof qualityColumns)[number];

// Names in alphabetical order, numbers by value: A2 before A10.
const compareNames = new Intl.Collator("en", {
  numeric: true,
  sensitivity: "base",
}).compare;

const sortValue = (location: StorageLocationModel, key: SortKey) =>
  key === "volume"
    ? location.matchVolumeTon
    : key === "location"
      ? null
      : location.averages[key];

// Locations without the value go last whichever way the column is sorted.
const sortLocations = (
  locations: StorageLocationModel[],
  { key, direction }: NonNullable<StoragePageViewState["sort"]>,
) => {
  const sign = direction === "asc" ? 1 : -1;

  return [...locations].sort((first, second) => {
    if (key === "location") {
      return (
        sign *
        (compareNames(first.location, second.location) ||
          compareNames(first.plant, second.plant))
      );
    }
    const a = sortValue(first, key);
    const b = sortValue(second, key);

    if (a === null || b === null) return a === null ? (b === null ? 0 : 1) : -1;

    return sign * (a - b);
  });
};

/** Grid of the value columns, shared by the header and each location. */
const valueGridClassName =
  "grid min-w-0 flex-1 grid-cols-3 gap-2 sm:grid-cols-[1.5fr_repeat(6,minmax(0,1fr))]";

const locationKey = (location: StorageLocationModel) =>
  `${location.plant}|${location.location}`;

/**
 * How the location list is split: not at all, into tabs per factory, or only
 * the merged batches of closing ponds, where the system holds them (PS00).
 */
type GroupMode = "none" | "factory" | "closing";

type LocationGroup = {
  key: string;
  label: string;
  isUnknown: boolean;
  locations: StorageLocationModel[];
  batchCount: number;
};

const groupModes: GroupMode[] = ["none", "factory", "closing"];

const markerOrder: MaterialMarker[] = ["tnr", "fsc"];

// A location holds one kind of rubber: TNR locations only TNR, FSC ones only
// FSC, so the markers of its batches' rubber types tell which it is.
const getLocationMarkers = (location: StorageLocationModel) => {
  const markers = new Set<MaterialMarker>();

  location.batches.forEach((batch) =>
    getMaterialLabelParts(batch.materialDescription).markers.forEach((marker) =>
      markers.add(marker),
    ),
  );

  return markerOrder.filter((marker) => markers.has(marker));
};

/** The kind of rubber a location holds, as on the dashboard's material filter. */
type RubberType = "nonTnr" | "tnr" | "fsc";

const rubberTypes: RubberType[] = ["nonTnr", "tnr", "fsc"];

const getRubberType = (location: StorageLocationModel): RubberType => {
  const markers = getLocationMarkers(location);

  return markers.includes("fsc")
    ? "fsc"
    : markers.includes("tnr")
      ? "tnr"
      : "nonTnr";
};

const markerClassNames: Record<MaterialMarker, string> = {
  tnr: "border-[color-mix(in_srgb,var(--tnr-label)_40%,transparent)] bg-[color-mix(in_srgb,var(--tnr-label)_10%,transparent)] text-[var(--tnr-label)]",
  fsc: "border-[color-mix(in_srgb,var(--fsc-label)_40%,transparent)] bg-[color-mix(in_srgb,var(--fsc-label)_10%,transparent)] text-[var(--fsc-label)]",
};

export class StoragePageView extends Component<
  StoragePageViewProps,
  StoragePageViewState
> {
  state: StoragePageViewState = {
    managing: false,
    viewing: null,
    groupMode: "none",
    activeGroup: null,
    rubberTypes: [],
    sort: null,
  };

  private isShown = (location: StorageLocationModel) =>
    !this.state.rubberTypes.length ||
    this.state.rubberTypes.includes(getRubberType(location));

  /** The locations of the chosen kinds of rubber, in the chosen order. */
  private getShownLocations() {
    const shown = this.props.locations.filter(this.isShown);

    return this.state.sort ? sortLocations(shown, this.state.sort) : shown;
  }

  // A new column starts with the largest value first (names A to Z); the
  // same column again flips the order, and a third time goes back to the
  // usual order by name.
  private toggleSort(key: SortKey) {
    this.setState(({ sort }) => {
      const first = key === "location" ? "asc" : "desc";

      if (sort?.key !== key) return { sort: { key, direction: first } };
      if (sort.direction === first) {
        return {
          sort: { key, direction: first === "asc" ? "desc" : "asc" },
        };
      }

      return { sort: null };
    });
  }

  private getSortLabels(): Record<SortKey, string> {
    const t = this.getText();

    return {
      location: t.sort.location,
      volume: t.volume,
      ...Object.fromEntries(
        qualityColumns.map((key) => [key, storageQualityLabels[key]]),
      ),
    } as Record<SortKey, string>;
  }

  private renderSortButton(key: SortKey, label: string, isChip = false) {
    const { sort } = this.state;
    const isActive = sort?.key === key;
    const Icon = !isActive
      ? ChevronsUpDown
      : sort.direction === "asc"
        ? ArrowUp
        : ArrowDown;

    return (
      <Button.Native
        key={key}
        aria-sort={
          isActive
            ? sort.direction === "asc"
              ? "ascending"
              : "descending"
            : undefined
        }
        className={clsx(
          "group/sort inline-flex min-w-0 items-center gap-1 text-xs font-semibold transition-colors",
          isChip
            ? clsx(
                "rounded-full border px-2.5 py-1",
                isActive
                  ? "border-accent bg-accent-soft text-accent"
                  : "border-separator/70 bg-surface text-muted hover:border-accent/60 hover:text-accent",
              )
            : isActive
              ? "text-accent"
              : "text-muted hover:text-foreground",
        )}
        title={this.getText().sort.by(label)}
        onClick={() => this.toggleSort(key)}
      >
        <span className="truncate">{label}</span>
        <Icon
          aria-hidden
          className={clsx(
            "shrink-0",
            !isActive && "opacity-40 group-hover/sort:opacity-100",
          )}
          size={13}
        />
      </Button.Native>
    );
  }

  /**
   * Column headers to sort by: lined up with the location rows on wide
   * screens, a row of chips where each location stacks.
   */
  private renderSortHeader() {
    const t = this.getText().sort;
    const labels = this.getSortLabels();
    const keys = Object.keys(labels) as SortKey[];

    return (
      <>
        <div className="hidden items-center gap-4 rounded-lg border border-transparent bg-surface-secondary/60 px-4 py-2 lg:flex">
          <span className="flex w-80 shrink-0 pl-[3.25rem]">
            {this.renderSortButton("location", labels.location)}
          </span>
          <span
            className={clsx(
              valueGridClassName,
              "border-l border-transparent pl-4",
            )}
          >
            {keys
              .filter((key) => key !== "location")
              .map((key) => this.renderSortButton(key, labels[key]))}
          </span>
          <span aria-hidden className="w-[18px] shrink-0" />
        </div>
        <div className="flex flex-wrap items-center gap-1.5 lg:hidden">
          <span className="mr-1 text-xs font-semibold text-muted">
            {t.label}
          </span>
          {keys.map((key) => this.renderSortButton(key, labels[key], true))}
        </div>
      </>
    );
  }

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
    const locations = this.getShownLocations();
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
          value={this.format(volume, 0)}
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
              {location.closing ? (
                <span className="inline-flex w-fit max-w-full items-center gap-1 rounded-md bg-warning-soft px-1.5 py-0.5 text-xs font-semibold text-warning">
                  <Lock className="shrink-0" size={12} />
                  <span className="truncate">
                    {t.closing.badge} ·{" "}
                    {t.closing.system(describeSystemLocations(location))}
                  </span>
                </span>
              ) : null}
              {/* One line each, whatever their width: the factory (with the
                  TNR / FSC badges), then the batches with quality data. */}
              <span className="flex flex-col items-start gap-1 text-xs">
                {this.state.groupMode !== "factory" ||
                getLocationMarkers(location).length ? (
                  <span className="flex flex-wrap items-center gap-1.5">
                    {this.state.groupMode !== "factory" ? (
                      <span className="inline-flex items-center gap-1 rounded-md bg-surface-secondary px-1.5 py-0.5 font-medium">
                        <Factory size={12} />
                        {location.factoryCode
                          ? this.factoryLabel(location.factoryCode)
                          : t.unknownFactory}
                      </span>
                    ) : null}
                    {this.renderMarkers(location)}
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
          <span
            className={clsx(
              valueGridClassName,
              "border-t border-separator/60 pt-3 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-4",
            )}
          >
            <span className="min-w-0">
              <span className="block truncate text-xs text-muted lg:hidden">
                {t.volume}
              </span>
              <span className="text-base font-extrabold tabular-nums text-accent">
                {this.format(location.matchVolumeTon, 0)}
              </span>{" "}
              <span className="text-xs font-bold text-muted">{tonUnit}</span>
            </span>
            {qualityColumns.map((quality) => (
              <span key={quality} className="min-w-0">
                <span className="block truncate text-xs text-muted lg:hidden">
                  {storageQualityLabels[quality]}
                </span>
                <span className="text-base font-bold tabular-nums">
                  {this.format(location.averages[quality])}
                </span>
              </span>
            ))}
          </span>
          <ChevronRight
            aria-hidden
            className={clsx(
              "hidden shrink-0 text-muted transition-transform group-hover:translate-x-0.5 group-hover:text-accent lg:block",
              !hasBatches && "invisible",
            )}
            size={18}
          />
        </Button.Native>
      </li>
    );
  }

  /** Badges telling a TNR or FSC location apart from the others. */
  private renderMarkers(location: StorageLocationModel) {
    const t = this.getText().markers;

    return getLocationMarkers(location).map((marker) => (
      <span
        key={marker}
        className={clsx(
          "rounded-md border px-1.5 py-0.5 font-extrabold tracking-wide",
          markerClassNames[marker],
        )}
        title={t[marker]}
      >
        {marker.toUpperCase()}
      </span>
    ));
  }

  /**
   * One tab per factory, the most matching batches first, unknown factories
   * last. Locations keep their order.
   */
  private getGroups(): LocationGroup[] {
    const locations = this.getShownLocations();
    const t = this.getText();
    const groups = new Map<string, LocationGroup>();

    locations.forEach((location) => {
      const key = location.factoryCode ?? "";
      const group = groups.get(key) ?? {
        key,
        label: location.factoryCode
          ? this.factoryLabel(location.factoryCode)
          : t.unknownFactory,
        isUnknown: location.factoryCode === null,
        locations: [],
        batchCount: 0,
      };

      group.locations.push(location);
      group.batchCount += location.batches.length;
      groups.set(key, group);
    });

    return [...groups.values()].sort(
      (first, second) =>
        Number(first.isUnknown) - Number(second.isUnknown) ||
        second.batchCount - first.batchCount,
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

  private renderRubberTypeSelect() {
    const t = this.getText().rubberType;

    return (
      <Select
        bordered
        aria-label={t.label}
        borderColor="separator"
        borderRadius="lg"
        className="w-full min-w-44 sm:w-48"
        formatMultipleSelection={t.selected}
        options={rubberTypes.map((type) => ({
          id: type,
          label: t.types[type],
        }))}
        placeholder={t.all}
        selectedKeys={this.state.rubberTypes}
        selectionMode="multiple"
        triggerClassName="h-9 min-h-9 bg-field-background text-sm"
        onMultiSelectionChange={(keys) =>
          this.setState({
            rubberTypes: rubberTypes.filter((type) => keys.includes(type)),
            activeGroup: null,
          })
        }
      />
    );
  }

  private renderTab(
    key: string | null,
    label: string,
    count: number,
    isActive: boolean,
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
        <span className={isActive ? undefined : "text-foreground"}>
          {label}
        </span>
        <span className="rounded-md bg-surface-secondary px-1.5 text-xs tabular-nums text-muted">
          {count.toLocaleString()}
        </span>
      </Button.Native>
    );
  }

  // One row per merged batch the system holds in PS00, with the pond its
  // rubber is actually in; opening a row shows that pond.
  private renderClosing(locations: StorageLocationModel[]) {
    const t = this.getText();
    const tonUnit = getDictionary(this.props.language).charts.tonUnit;
    const rows = locations.flatMap((location) =>
      (location.closing?.mergedBatches ?? []).map((merged) => ({
        location,
        merged,
        quality: location.batches.find((batch) => batch.batch === merged.batch),
      })),
    );

    if (!rows.length)
      return (
        <p className="rounded-xl border border-dashed border-separator px-4 py-10 text-center text-sm text-muted">
          {t.closing.none}
        </p>
      );

    return (
      <ul className="flex flex-col gap-2">
        {rows.map(({ location, merged, quality }) => (
          <li key={`${locationKey(location)}|${merged.batch}`}>
            <Button.Native
              className="group flex w-full flex-col gap-4 rounded-xl border border-separator/70 bg-surface p-4 text-left transition-colors hover:border-accent/60 hover:bg-accent-soft/30 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent lg:flex-row lg:items-center"
              onClick={() => this.setState({ viewing: locationKey(location) })}
            >
              <span className="flex min-w-0 items-start gap-3 lg:w-80 lg:shrink-0">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-warning-soft text-warning">
                  <Lock size={19} />
                </span>
                <span className="flex min-w-0 flex-1 flex-col gap-1.5">
                  <span className="min-w-0">
                    <span className="block truncate font-bold">
                      {merged.systemPlant} · {merged.systemLocation}
                    </span>
                    <span className="block truncate text-xs text-muted">
                      {t.batch} {merged.batch}
                    </span>
                  </span>
                  <span className="inline-flex w-fit max-w-full items-center gap-1 rounded-md bg-warning-soft px-1.5 py-0.5 text-xs font-semibold text-warning">
                    <Warehouse className="shrink-0" size={12} />
                    <span className="truncate">
                      {t.closing.fromPond(
                        `${location.plant} · ${location.location}${location.name ? ` — ${location.name}` : ""}`,
                      )}
                    </span>
                  </span>
                </span>
              </span>
              <span
                className={clsx(
                  valueGridClassName,
                  "border-t border-separator/60 pt-3 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-4",
                )}
              >
                <span className="min-w-0">
                  <span className="block truncate text-xs text-muted">
                    {t.volume}
                  </span>
                  <span className="text-base font-extrabold tabular-nums text-accent">
                    {quality ? this.format(quality.volumeTon, 0) : "-"}
                  </span>{" "}
                  <span className="text-xs font-bold text-muted">
                    {tonUnit}
                  </span>
                </span>
                {qualityColumns.map((key) => (
                  <span key={key} className="min-w-0">
                    <span className="block truncate text-xs text-muted">
                      {storageQualityLabels[key]}
                    </span>
                    <span className="text-base font-bold tabular-nums">
                      {this.format(quality?.values[key] ?? null)}
                    </span>
                  </span>
                ))}
              </span>
              <ChevronRight
                aria-hidden
                className="hidden shrink-0 text-muted transition-transform group-hover:translate-x-0.5 group-hover:text-accent lg:block"
                size={18}
              />
            </Button.Native>
          </li>
        ))}
      </ul>
    );
  }

  // Grouped, the list is split into tabs rather than one heading after
  // another.
  private renderLocations() {
    const locations = this.getShownLocations();
    const { groupMode, activeGroup } = this.state;
    const t = this.getText().group;

    if (groupMode === "closing") return this.renderClosing(locations);
    if (groupMode === "none") {
      return (
        <div className="flex flex-col gap-2">
          {this.renderSortHeader()}
          <ul className="flex flex-col gap-2">
            {locations.map((location) => this.renderLocation(location))}
          </ul>
        </div>
      );
    }
    const groups = this.getGroups();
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
            ),
          )}
        </div>
        {this.renderSortHeader()}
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
  private renderRecommendation(
    recommendation: StorageRecommendation,
    rank: number,
  ) {
    const { location, checks, metCount } = recommendation;
    const t = this.getText();
    const tonUnit = getDictionary(this.props.language).charts.tonUnit;

    return (
      <li key={locationKey(location)}>
        <Button.Native
          className="group flex w-full flex-col gap-3 rounded-xl border border-separator/70 bg-surface p-4 text-left transition-colors hover:border-accent/60 hover:bg-accent-soft/30 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          onClick={() => this.setState({ viewing: locationKey(location) })}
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
                    ? this.factoryLabel(location.factoryCode)
                    : t.unknownFactory}
                </span>
                <span>
                  · {this.format(location.matchVolumeTon, 0)} {tonUnit}
                </span>
                {this.renderMarkers(location)}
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

  private renderRecommendations() {
    const { search } = this.props;
    const recommendations = this.props.recommendations.filter(({ location }) =>
      this.isShown(location),
    );
    const t = this.getText();
    const { groupMode, activeGroup } = this.state;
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
      label: code ? this.factoryLabel(code) : t.unknownFactory,
      items: recommendations.filter(
        ({ location }) => (location.factoryCode ?? "") === code,
      ),
    }));
    const active =
      groupMode === "factory"
        ? groups.find((group) => group.key === activeGroup)
        : undefined;
    const shown = active ? active.items : ranked;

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
        {groupMode === "factory" ? (
          <div
            className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1"
            role="tablist"
          >
            {this.renderTab(null, t.group.all, ranked.length, !active)}
            {groups.map((group) =>
              this.renderTab(
                group.key,
                group.label,
                group.items.length,
                group === active,
              ),
            )}
          </div>
        ) : null}
        {active ? (
          <p className="text-xs font-semibold text-muted">
            {t.recommend.top(active.items.length)}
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

  // What the locations are narrowed by: the grade, then the limits.
  private renderSearchSummary() {
    const { grades, search } = this.props;
    const t = this.getText();
    const grade = grades.find((item) => item.id === search.gradeId);
    const parts = [
      grade ? `${grade.customer} · ${grade.grade}` : search.customer,
      grade?.factoryCodes.length
        ? t.group.approvedOnly(
            grade.factoryCodes.map(this.factoryLabel).join(", "),
          )
        : null,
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
    const shown = this.getShownLocations();
    const hasRecommendations =
      isSearching &&
      this.props.recommendations.some(({ location }) => this.isShown(location));
    // Locations exist but none holds the chosen kinds of rubber.
    const isFilteredOut =
      shown.length === 0 &&
      (locations.length > 0 ||
        (isSearching && this.props.recommendations.length > 0));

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
            actions={
              locations.length || this.props.recommendations.length ? (
                <div className="flex flex-wrap items-center gap-3">
                  {this.renderRubberTypeSelect()}
                  {shown.length || hasRecommendations
                    ? this.renderModeSwitch()
                    : null}
                </div>
              ) : undefined
            }
            description={this.renderSearchSummary()}
            title={t.locations(shown.length.toLocaleString())}
          />
          {shown.length ? (
            this.renderLocations()
          ) : hasRecommendations ? (
            this.renderRecommendations()
          ) : (
            <p className="rounded-xl border border-dashed border-separator px-4 py-10 text-center text-sm text-muted">
              {isFilteredOut
                ? t.rubberType.none
                : isSearching
                  ? t.noMatch
                  : t.noStock}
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
