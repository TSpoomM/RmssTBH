"use client";

import type {
  CustomerGradeActions,
  CustomerGradeModel,
} from "@/src/core/models/storage";
import type {
  StorageLocationModel,
  StorageQualityKey,
} from "@/src/core/models/storage";
import type { StorageRecommendation } from "@/src/core/domain/storage/recommendation";
import type { LanguageMode } from "@/src/lib/navigation";

import { Component } from "react";
import clsx from "clsx";

import { KpiRow, KpiTile } from "@/src/components/layout/kpiTile";
import { Panel, PanelHeader } from "@/src/components/layout/panel";
import { PageHeader } from "@/src/components/layout/pageHeader";
import { CustomerGradeManager } from "@/src/components/storage/gradeManager";
import { LimitPills } from "@/src/components/storage/limitPills";
import { StorageFilterBar } from "@/src/components/storage/filterBar";
import {
  getClosingRows,
  StorageClosingList,
  StorageLocationRow,
  StorageSortHeader,
  StorageTab,
} from "@/src/components/storage/locationList";
import {
  formatStorageNumber,
  StorageLocationModal,
} from "@/src/components/storage/locationModal";
import { StorageRecommendations } from "@/src/components/storage/recommendations";
import { Select } from "@/src/components/ui/select";
import {
  getRubberType,
  locationKey,
  rubberTypes,
  sortLocations,
  type RubberType,
  type StorageSort,
  type StorageSortKey,
} from "@/src/core/domain/storage/locations";
import {
  storageGradeKeys,
  storageQualityKeys,
  type StorageSearch,
} from "@/src/core/domain/storage/quality";
import { getDictionary } from "@/src/i18n/dictionary";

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
  /** The factories shown (by code, "" for unknown); empty shows them all. */
  activeGroups: string[];
  /** Whether the closing ponds' merged batches are shown instead. */
  showClosing: boolean;
  /** The kinds of rubber shown; empty shows every kind. */
  rubberTypes: RubberType[];
  /** The column the list is sorted by; null keeps the server's order. */
  sort: StorageSort | null;
};

type LocationGroup = {
  key: string;
  label: string;
  isUnknown: boolean;
  locations: StorageLocationModel[];
  batchCount: number;
};

// The storage locations matching a search (or every one), grouped by factory
// with their quality averages; when none meets every limit, the closest
// ones. The rows and suggestions are drawn by storageLocationList and
// storageRecommendations.
export class StoragePageView extends Component<
  StoragePageViewProps,
  StoragePageViewState
> {
  state: StoragePageViewState = {
    managing: false,
    viewing: null,
    activeGroups: [],
    showClosing: false,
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
  private toggleSort = (key: StorageSortKey) => {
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
  };

  private open = (key: string) => this.setState({ viewing: key });

  // A factory tab turns that factory on or off, so several can show
  // together; null (the "all" tab) shows every factory again.
  private toggleGroup = (key: string | null) =>
    this.setState(({ activeGroups }) => ({
      activeGroups:
        key === null
          ? []
          : activeGroups.includes(key)
            ? activeGroups.filter((group) => group !== key)
            : [...activeGroups, key],
    }));

  // Every pond, or only the closing ponds' merged batches: a mode of its
  // own, so it works with the factories picked.
  private setClosing = (showClosing: boolean) => this.setState({ showClosing });

  private factoryLabel = (code: string) =>
    this.props.factories.find((factory) => factory.value === code)?.label ??
    code;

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
    const { language } = this.props;
    const locations = this.getShownLocations();
    const t = this.getText().kpi;
    const tonUnit = getDictionary(language).charts.tonUnit;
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
          value={formatStorageNumber(volume, language, 0)}
        />
        <KpiTile
          hint={t.weighted}
          label={t.drc}
          unit="%"
          value={formatStorageNumber(
            drcWeight > 0 ? drcWeighted / drcWeight : null,
            language,
          )}
        />
      </KpiRow>
    );
  }

  /**
   * One tab per factory, the most matching batches first, unknown factories
   * last. Locations keep their order.
   */
  private getGroups(): LocationGroup[] {
    const t = this.getText();
    const groups = new Map<string, LocationGroup>();

    this.getShownLocations().forEach((location) => {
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
            activeGroups: [],
          })
        }
      />
    );
  }

  // Tabs: every location, one per factory, then the closing ponds' merged
  // batches (shown while any pond is closing).
  // Two rows above the list: the mode (every pond, or the closing ponds),
  // then the factories, any number of them together. The closing ponds
  // follow the factories picked.
  private renderLocations() {
    const { language } = this.props;
    const locations = this.getShownLocations();
    const t = this.getText().group;
    const groups = this.getGroups();
    // Factories left without locations by a new search drop out; none left
    // shows them all. The locations keep their order across factories.
    const active = groups.filter((group) =>
      this.state.activeGroups.includes(group.key),
    );
    const activeKeys = new Set(active.map((group) => group.key));
    const shown = active.length
      ? locations.filter((location) =>
          activeKeys.has(location.factoryCode ?? ""),
        )
      : locations;
    const closingCount = getClosingRows(shown).length;
    const isClosing = this.state.showClosing;
    // In the closing mode each factory counts its closing batches.
    const countOf = (group: LocationGroup) =>
      isClosing
        ? getClosingRows(group.locations).length
        : group.locations.length;

    return (
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <div
            aria-label={t.modeLabel}
            className="inline-flex shrink-0 rounded-xl border border-separator bg-surface-secondary p-1"
            role="group"
          >
            {[
              { closing: false, label: t.modeAll, count: shown.length },
              { closing: true, label: t.closing, count: closingCount },
            ].map((mode) => (
              <button
                key={mode.label}
                aria-pressed={isClosing === mode.closing}
                className={clsx(
                  "inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-sm font-bold transition-colors",
                  isClosing === mode.closing
                    ? "bg-accent text-accent-foreground shadow-sm"
                    : "text-muted hover:bg-accent-soft hover:text-accent",
                )}
                type="button"
                onClick={() => this.setClosing(mode.closing)}
              >
                {mode.label}
                <span
                  className={clsx(
                    "rounded-md px-1.5 text-xs tabular-nums",
                    isClosing === mode.closing
                      ? "bg-white/20"
                      : "bg-surface text-muted",
                  )}
                >
                  {mode.count.toLocaleString()}
                </span>
              </button>
            ))}
          </div>
          <div className="-mx-1 flex min-w-0 flex-1 items-center gap-2 overflow-x-auto px-1 py-0.5">
            <StorageTab
              count={groups.reduce((sum, group) => sum + countOf(group), 0)}
              isActive={!active.length}
              label={t.all}
              onSelect={() => this.toggleGroup(null)}
            />
            {groups.map((group) => (
              <StorageTab
                key={group.key}
                isToggle
                count={countOf(group)}
                isActive={activeKeys.has(group.key)}
                label={group.label}
                onSelect={() => this.toggleGroup(group.key)}
              />
            ))}
            {groups.length > 1 ? (
              <span className="shrink-0 pl-1 text-xs whitespace-nowrap text-muted">
                {active.length > 1 ? t.selected(active.length) : t.multiHint}
              </span>
            ) : null}
          </div>
        </div>
        {isClosing ? (
          closingCount ? (
            <StorageClosingList
              language={language}
              locations={shown}
              onOpen={this.open}
            />
          ) : (
            <p className="rounded-xl border border-dashed border-separator px-4 py-6 text-center text-sm text-muted">
              {t.noClosing}
            </p>
          )
        ) : (
          <>
            <StorageSortHeader
              language={language}
              sort={this.state.sort}
              onToggle={this.toggleSort}
            />
            <ul className="flex flex-col gap-2">
              {shown.map((location) => (
                <StorageLocationRow
                  key={locationKey(location)}
                  factoryLabel={this.factoryLabel}
                  language={language}
                  location={location}
                  showFactory={active.length !== 1}
                  onOpen={this.open}
                />
              ))}
            </ul>
          </>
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
          <LimitPills
            limits={search.limits}
            none={t.filter.noLimits}
            tolerances={search.tolerances}
          />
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
    const recommendations = this.props.recommendations.filter(({ location }) =>
      this.isShown(location),
    );
    const hasRecommendations = isSearching && recommendations.length > 0;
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
              locations.length || this.props.recommendations.length
                ? this.renderRubberTypeSelect()
                : undefined
            }
            description={this.renderSearchSummary()}
            title={t.locations(shown.length.toLocaleString())}
          />
          {shown.length ? (
            this.renderLocations()
          ) : hasRecommendations ? (
            <StorageRecommendations
              activeGroups={this.state.activeGroups}
              factoryLabel={this.factoryLabel}
              grades={grades}
              language={language}
              recommendations={recommendations}
              search={search}
              onOpen={this.open}
              onToggleGroup={this.toggleGroup}
            />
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
