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
  /** The tab shown: a factory, the closing ponds, or null for every location. */
  activeGroup: string | null;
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

/**
 * The tab of the merged batches of closing ponds, where the system holds them
 * (PS00). Factory tabs are keyed by factory code, so it cannot clash.
 */
const closingTab = "__closing";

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

  private selectGroup = (activeGroup: string | null) =>
    this.setState({ activeGroup });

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
            activeGroup: null,
          })
        }
      />
    );
  }

  // Tabs: every location, one per factory, then the closing ponds' merged
  // batches (shown while any pond is closing).
  private renderLocations() {
    const { language } = this.props;
    const locations = this.getShownLocations();
    const { activeGroup } = this.state;
    const t = this.getText().group;
    const groups = this.getGroups();
    const closingCount = getClosingRows(locations).length;
    const isClosing = activeGroup === closingTab && closingCount > 0;
    // A tab left without locations by a new search shows them all.
    const active = groups.find((group) => group.key === activeGroup);
    const shown = active ? active.locations : locations;

    return (
      <div className="flex flex-col gap-3">
        <div
          className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1"
          role="tablist"
        >
          <StorageTab
            count={locations.length}
            isActive={!active && !isClosing}
            label={t.all}
            onSelect={() => this.selectGroup(null)}
          />
          {groups.map((group) => (
            <StorageTab
              key={group.key}
              count={group.locations.length}
              isActive={group === active}
              label={group.label}
              onSelect={() => this.selectGroup(group.key)}
            />
          ))}
          {closingCount ? (
            <StorageTab
              count={closingCount}
              isActive={isClosing}
              label={t.closing}
              onSelect={() => this.selectGroup(closingTab)}
            />
          ) : null}
        </div>
        {isClosing ? (
          <StorageClosingList
            language={language}
            locations={locations}
            onOpen={this.open}
          />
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
                  showFactory={!active}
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
              activeGroup={this.state.activeGroup}
              factoryLabel={this.factoryLabel}
              grades={grades}
              language={language}
              recommendations={recommendations}
              search={search}
              onOpen={this.open}
              onSelectGroup={this.selectGroup}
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
