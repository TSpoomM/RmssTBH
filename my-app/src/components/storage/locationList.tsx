"use client";

import type { StorageLocationModel } from "@/src/core/models/storage";
import type { MaterialMarker } from "@/src/core/domain/materialLabel";
import type { LanguageMode } from "@/src/lib/navigation";

import { Component } from "react";
import clsx from "clsx";
import {
  ArrowDown,
  ArrowUp,
  ChevronRight,
  ChevronsUpDown,
  Factory,
  Lock,
  Warehouse,
  Check,
  Diff as PlusMinus,
} from "lucide-react";

import {
  describeSystemLocations,
  formatStorageNumber,
} from "@/src/components/storage/locationModal";
import { Button } from "@/src/components/ui/button";
import {
  getLocationMarkers,
  locationKey,
  storageQualityColumns,
  type StorageSort,
  type StorageSortKey,
} from "@/src/core/domain/storage/locations";
import { storageQualityLabels } from "@/src/core/domain/storage/quality";
import { getDictionary } from "@/src/i18n/dictionary";

/** Grid of the value columns, shared by the header and each location. */
export const valueGridClassName =
  "grid min-w-0 flex-1 grid-cols-3 gap-2 sm:grid-cols-[1.5fr_repeat(6,minmax(0,1fr))]";

const markerClassNames: Record<MaterialMarker, string> = {
  tnr: "border-[color-mix(in_srgb,var(--tnr-label)_40%,transparent)] bg-[color-mix(in_srgb,var(--tnr-label)_10%,transparent)] text-[var(--tnr-label)]",
  fsc: "border-[color-mix(in_srgb,var(--fsc-label)_40%,transparent)] bg-[color-mix(in_srgb,var(--fsc-label)_10%,transparent)] text-[var(--fsc-label)]",
};

const storageText = (language: LanguageMode) =>
  getDictionary(language).pages.storage;

type LocationMarkersProps = {
  language: LanguageMode;
  location: StorageLocationModel;
};

/** Badges telling a TNR or FSC location apart from the others. */
export class LocationMarkers extends Component<LocationMarkersProps> {
  render() {
    const t = storageText(this.props.language).markers;

    return getLocationMarkers(this.props.location).map((marker) => (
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
}

type StorageTabProps = {
  label: string;
  count: number;
  isActive: boolean;
  onSelect: () => void;
  /** One of several that can be on together (a factory): a check when on. */
  isToggle?: boolean;
};

/** One tab of the location (or suggestion) groups, with its count. */
export class StorageTab extends Component<StorageTabProps> {
  render() {
    const { count, isActive, label } = this.props;

    return (
      <Button.Native
        aria-pressed={this.props.isToggle ? isActive : undefined}
        aria-selected={this.props.isToggle ? undefined : isActive}
        className={clsx(
          "inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm font-semibold transition-colors",
          isActive
            ? "border-accent bg-accent-soft text-accent"
            : "border-separator/70 bg-surface text-muted hover:border-accent/60 hover:text-accent",
        )}
        role={this.props.isToggle ? undefined : "tab"}
        onClick={this.props.onSelect}
      >
        {this.props.isToggle && isActive ? (
          <Check aria-hidden className="-ml-0.5" size={14} strokeWidth={3} />
        ) : null}
        <span className={isActive ? undefined : "text-foreground"}>
          {label}
        </span>
        <span className="rounded-md bg-surface-secondary px-1.5 text-xs tabular-nums text-muted">
          {count.toLocaleString()}
        </span>
      </Button.Native>
    );
  }
}

type StorageSortHeaderProps = {
  language: LanguageMode;
  sort: StorageSort | null;
  onToggle: (key: StorageSortKey) => void;
};

/**
 * Column headers to sort by: lined up with the location rows on wide
 * screens, a row of chips where each location stacks.
 */
export class StorageSortHeader extends Component<StorageSortHeaderProps> {
  private getLabels(): Record<StorageSortKey, string> {
    const t = storageText(this.props.language);

    return {
      location: t.sort.location,
      volume: t.volume,
      ...Object.fromEntries(
        storageQualityColumns.map((key) => [key, storageQualityLabels[key]]),
      ),
    } as Record<StorageSortKey, string>;
  }

  private renderButton(key: StorageSortKey, label: string, isChip = false) {
    const { sort } = this.props;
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
        title={storageText(this.props.language).sort.by(label)}
        onClick={() => this.props.onToggle(key)}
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

  render() {
    const t = storageText(this.props.language).sort;
    const labels = this.getLabels();
    const keys = Object.keys(labels) as StorageSortKey[];

    return (
      <>
        <div className="hidden items-center gap-4 rounded-lg border border-transparent bg-surface-secondary/60 px-4 py-2 lg:flex">
          <span className="flex w-80 shrink-0 pl-[3.25rem]">
            {this.renderButton("location", labels.location)}
          </span>
          <span
            className={clsx(
              valueGridClassName,
              "border-l border-transparent pl-4",
            )}
          >
            {keys
              .filter((key) => key !== "location")
              .map((key) => this.renderButton(key, labels[key]))}
          </span>
          <span aria-hidden className="w-[18px] shrink-0" />
        </div>
        <div className="flex flex-wrap items-center gap-1.5 lg:hidden">
          <span className="mr-1 text-xs font-semibold text-muted">
            {t.label}
          </span>
          {keys.map((key) => this.renderButton(key, labels[key], true))}
        </div>
      </>
    );
  }
}

type LocationRowProps = {
  language: LanguageMode;
  location: StorageLocationModel;
  // The factory is named on each row when the list mixes factories.
  showFactory: boolean;
  factoryLabel: (code: string) => string;
  onOpen: (key: string) => void;
};

/**
 * A location with its factory, kind of rubber, batches with quality data and
 * the averages a grade is chosen by, so most locations need not be opened.
 */
export class StorageLocationRow extends Component<LocationRowProps> {
  render() {
    const { language, location, showFactory } = this.props;
    const t = storageText(language);
    const tonUnit = getDictionary(language).charts.tonUnit;
    const format = (value: number | null, digits = 2) =>
      formatStorageNumber(value, language, digits);
    const hasBatches = location.batches.length > 0;

    return (
      <li>
        <Button.Native
          className={clsx(
            "group flex w-full flex-col gap-4 rounded-xl border bg-surface p-4 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent lg:flex-row lg:items-center",
            hasBatches
              ? "border-separator/70 hover:border-accent/60 hover:bg-accent-soft/30"
              : "cursor-default border-dashed border-separator/70 opacity-75",
          )}
          disabled={!hasBatches}
          onClick={() => this.props.onOpen(locationKey(location))}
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
              {location.outsideSpec?.length ? (
                <span
                  className="inline-flex w-fit max-w-full items-center gap-1 rounded-md border border-[#f59e0b]/60 bg-[#fef3c7] px-1.5 py-0.5 text-xs font-bold text-[#b45309]"
                  title={t.withinTolerance.hint(
                    location.outsideSpec
                      .map((key) => storageQualityLabels[key])
                      .join(", "),
                  )}
                >
                  <PlusMinus aria-hidden className="shrink-0" size={12} />
                  <span className="truncate">
                    {t.withinTolerance.badge} ·{" "}
                    {location.outsideSpec
                      .map((key) => storageQualityLabels[key])
                      .join(", ")}
                  </span>
                </span>
              ) : null}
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
                {showFactory || getLocationMarkers(location).length ? (
                  <span className="flex flex-wrap items-center gap-1.5">
                    {showFactory ? (
                      <span className="inline-flex items-center gap-1 rounded-md bg-surface-secondary px-1.5 py-0.5 font-medium">
                        <Factory size={12} />
                        {location.factoryCode
                          ? this.props.factoryLabel(location.factoryCode)
                          : t.unknownFactory}
                      </span>
                    ) : null}
                    <LocationMarkers language={language} location={location} />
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
                {format(location.matchVolumeTon, 0)}
              </span>{" "}
              <span className="text-xs font-bold text-muted">{tonUnit}</span>
            </span>
            {storageQualityColumns.map((quality) => (
              <span key={quality} className="min-w-0">
                <span className="block truncate text-xs text-muted lg:hidden">
                  {storageQualityLabels[quality]}
                </span>
                <span
                  className={clsx(
                    "text-base font-bold tabular-nums",
                    // Outside the spec, within its tolerance.
                    location.outsideSpec?.includes(quality) &&
                      "rounded-md bg-[#fef3c7] px-1 text-[#b45309]",
                  )}
                  title={
                    location.outsideSpec?.includes(quality)
                      ? t.withinTolerance.badge
                      : undefined
                  }
                >
                  {format(location.averages[quality])}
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
}

/** One merged batch the system holds in PS00, with the pond it came from. */
export const getClosingRows = (locations: StorageLocationModel[]) =>
  locations.flatMap((location) =>
    (location.closing?.mergedBatches ?? []).map((merged) => ({
      location,
      merged,
      quality: location.batches.find((batch) => batch.batch === merged.batch),
    })),
  );

type ClosingListProps = {
  language: LanguageMode;
  locations: StorageLocationModel[];
  onOpen: (key: string) => void;
};

/**
 * The merged batches of closing ponds, each with the pond its rubber is
 * actually in; opening a row shows that pond.
 */
export class StorageClosingList extends Component<ClosingListProps> {
  render() {
    const { language } = this.props;
    const t = storageText(language);
    const tonUnit = getDictionary(language).charts.tonUnit;
    const format = (value: number | null, digits = 2) =>
      formatStorageNumber(value, language, digits);
    const rows = getClosingRows(this.props.locations);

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
              onClick={() => this.props.onOpen(locationKey(location))}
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
                    {quality ? format(quality.volumeTon, 0) : "-"}
                  </span>{" "}
                  <span className="text-xs font-bold text-muted">
                    {tonUnit}
                  </span>
                </span>
                {storageQualityColumns.map((key) => (
                  <span key={key} className="min-w-0">
                    <span className="block truncate text-xs text-muted">
                      {storageQualityLabels[key]}
                    </span>
                    <span className="text-base font-bold tabular-nums">
                      {format(quality?.values[key] ?? null)}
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
}
