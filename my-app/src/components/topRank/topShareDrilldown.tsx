"use client";

import type { ShareDrilldownModel } from "@/src/core/models/dashboard/shareDrilldown.model";
import type { LanguageMode } from "@/src/lib/navigation";

import { Component } from "react";
import clsx from "clsx";
import { Factory, MapPin, Package, Store } from "lucide-react";

import { ThemedColumnChart } from "@/src/components/charts/columnChart";
import { ThemedRankedBarChart } from "@/src/components/charts/rankedBarChart";
import { KpiTile } from "@/src/components/layout/kpiTile";
import { Panel, PanelHeader } from "@/src/components/layout/panel";
import { getDictionary } from "@/src/i18n/dictionary";
import { formatMonthLabel } from "@/src/lib/chartData";
import { integerFormatter } from "@/src/lib/formatters";

type ShareKind = "vendor" | "province" | "factory" | "material";

export type ShareOwner = {
  key: string;
  name: string;
  totalVolumeTon: number;
};

type TopShareDrilldownProps = {
  language: LanguageMode;
  topLimit: number;
  totalVolumeTon: number;
  vendors: ShareOwner[];
  provinces: ShareOwner[];
  factories: ShareOwner[];
  materials: ShareOwner[];
  vendorDrilldown: ShareDrilldownModel;
  provinceDrilldown: ShareDrilldownModel;
  factoryDrilldown: ShareDrilldownModel;
  materialDrilldown: ShareDrilldownModel;
};

type TopShareDrilldownState = {
  kind: ShareKind;
  // The selected owner's key; the #1 owner when unset or gone.
  selectedKey: string | null;
};

// A province's vendors can run into the hundreds; show the biggest only.
const vendorBreakdownLimit = 10;

const kindIcons = {
  vendor: Store,
  province: MapPin,
  factory: Factory,
  material: Package,
};

const shareFormatter = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

// The Top N vendors or provinces, or every factory or rubber type, as a
// ranked list with
// their share of all purchases; picking one shows, beside the list, where that
// vendor's rubber comes from (or who delivers from that province or to that
// factory or of that rubber type) and how many deliveries were made each month.
export class TopShareDrilldown extends Component<
  TopShareDrilldownProps,
  TopShareDrilldownState
> {
  state: TopShareDrilldownState = { kind: "vendor", selectedKey: null };

  private getOwners(kind: ShareKind) {
    return {
      vendor: this.props.vendors,
      province: this.props.provinces,
      factory: this.props.factories,
      material: this.props.materials,
    }[kind];
  }

  private getSelected() {
    const owners = this.getOwners(this.state.kind);

    return (
      owners.find((owner) => owner.key === this.state.selectedKey) ?? owners[0]
    );
  }

  private select(kind: ShareKind, selectedKey: string | null) {
    this.setState({ kind, selectedKey });
  }

  private share(volumeTon: number) {
    const { totalVolumeTon } = this.props;

    return totalVolumeTon > 0
      ? shareFormatter.format((volumeTon / totalVolumeTon) * 100)
      : "-";
  }

  private renderKindSwitch() {
    const t = getDictionary(this.props.language).pages.topVendors;
    const options = [
      { id: "vendor" as const, label: t.drilldownModeVendor },
      { id: "province" as const, label: t.drilldownModeProvince },
      { id: "factory" as const, label: t.drilldownModeFactory },
      { id: "material" as const, label: t.drilldownModeMaterial },
    ];

    return (
      <div
        aria-label={t.drilldownModeLabel}
        className="inline-flex w-max max-w-full flex-wrap rounded-xl border border-separator bg-surface-secondary p-1"
        role="group"
      >
        {options.map((option) => {
          const isActive = this.state.kind === option.id;
          const Icon = kindIcons[option.id];

          return (
            <button
              key={option.id}
              aria-pressed={isActive}
              className={clsx(
                "inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-sm font-bold transition-colors",
                isActive
                  ? "bg-accent text-accent-foreground shadow-sm"
                  : "text-muted hover:bg-accent-soft hover:text-accent",
              )}
              type="button"
              onClick={() => this.select(option.id, null)}
            >
              <Icon size={16} strokeWidth={2.3} />
              {option.label}
            </button>
          );
        })}
      </div>
    );
  }

  // Each owner with its share; the bars are relative to #1 so the smaller
  // ones stay readable. Everyone outside the Top N closes the list.
  private renderList() {
    const { language, totalVolumeTon } = this.props;
    const { kind } = this.state;
    const dictionary = getDictionary(language);
    const t = dictionary.pages.topVendors;
    const tonUnit = dictionary.charts.tonUnit;
    const owners = this.getOwners(kind);
    const selected = this.getSelected();
    const largest = Math.max(...owners.map((owner) => owner.totalVolumeTon), 0);
    const others = Math.max(
      0,
      totalVolumeTon -
        owners.reduce((sum, owner) => sum + owner.totalVolumeTon, 0),
    );

    return (
      // Kept in view beside the taller detail while it scrolls.
      <div className="flex min-w-0 flex-col gap-2 lg:sticky lg:top-4 lg:self-start">
        <ul
          aria-label={
            {
              vendor: t.drilldownModeVendor,
              province: t.drilldownModeProvince,
              factory: t.drilldownModeFactory,
              material: t.drilldownModeMaterial,
            }[kind]
          }
          className="-mx-1 flex max-h-96 flex-col gap-1 overflow-y-auto px-1 lg:max-h-[calc(100vh-8rem)]"
        >
          {owners.map((owner, index) => {
            const isSelected = owner === selected;

            return (
              <li key={owner.key}>
                <button
                  aria-current={isSelected ? "true" : undefined}
                  className={clsx(
                    "flex w-full flex-col gap-1.5 rounded-xl border px-3 py-2.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent",
                    isSelected
                      ? "border-accent bg-accent-soft"
                      : "border-transparent hover:border-separator hover:bg-surface-secondary",
                  )}
                  type="button"
                  onClick={() => this.select(kind, owner.key)}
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
                      title={owner.name}
                    >
                      {owner.name}
                    </span>
                    <span className="shrink-0 text-sm font-bold tabular-nums">
                      {this.share(owner.totalVolumeTon)}%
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
                          width: `${largest > 0 ? (owner.totalVolumeTon / largest) * 100 : 0}%`,
                        }}
                      />
                    </span>
                    <span className="w-24 shrink-0 text-right text-xs tabular-nums text-muted">
                      {integerFormatter.format(owner.totalVolumeTon)} {tonUnit}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
        {others >= 0.5 ? (
          <p className="flex items-center justify-between gap-3 rounded-xl border border-dashed border-separator px-3 py-2.5 text-sm text-muted">
            <span className="truncate">
              {
                {
                  vendor: t.pieVendorOthers,
                  province: t.pieProvinceOthers,
                  factory: t.pieFactoryOthers,
                  material: t.pieMaterialOthers,
                }[kind]
              }
            </span>
            <span className="shrink-0 tabular-nums">
              <span className="font-bold">{this.share(others)}%</span>
              <span className="text-xs">
                {" · "}
                {integerFormatter.format(others)} {tonUnit}
              </span>
            </span>
          </p>
        ) : null}
      </div>
    );
  }

  private renderDetail() {
    const { language } = this.props;
    const { kind } = this.state;
    const dictionary = getDictionary(language);
    const t = dictionary.pages.topVendors;
    const owners = this.getOwners(kind);
    const selected = this.getSelected();

    if (!selected) return this.renderEmpty();
    const drilldown = {
      vendor: this.props.vendorDrilldown,
      province: this.props.provinceDrilldown,
      factory: this.props.factoryDrilldown,
      material: this.props.materialDrilldown,
    }[kind];
    // A factory or rubber type shows as many of its vendors as the Top N.
    const breakdownLimit =
      kind === "factory" || kind === "material"
        ? this.props.topLimit
        : vendorBreakdownLimit;
    const Icon = kindIcons[kind];
    const breakdown = drilldown.breakdown.filter(
      (row) => row.ownerKey === selected.key,
    );
    const trips = drilldown.trips.filter(
      (row) => row.ownerKey === selected.key,
    );
    const tripCount = trips.reduce((sum, row) => sum + row.trips, 0);
    const tripVolume = trips.reduce((sum, row) => sum + row.totalVolumeTon, 0);
    const tonUnit = dictionary.charts.tonUnit;

    return (
      <div className="flex min-w-0 flex-col gap-5">
        <div className="flex min-w-0 items-center gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent">
            <Icon size={19} />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-muted">
              #{owners.indexOf(selected) + 1} ·{" "}
              {t.drilldownShare(this.share(selected.totalVolumeTon))}
            </p>
            <h3
              className="truncate text-lg font-bold text-foreground"
              title={selected.name}
            >
              {selected.name}
            </h3>
          </div>
        </div>
        <div className="grid min-w-0 grid-cols-2 gap-3 2xl:grid-cols-4">
          <KpiTile
            label={t.drilldownVolume}
            unit={tonUnit}
            value={integerFormatter.format(selected.totalVolumeTon)}
          />
          <KpiTile
            hint={t.drilldownTripsHint}
            label={t.drilldownTrips}
            tone="success"
            unit={t.tripUnit}
            value={integerFormatter.format(tripCount)}
          />
          <KpiTile
            label={t.drilldownAvgPerTrip}
            tone="warning"
            unit={tonUnit}
            value={
              tripCount > 0
                ? integerFormatter.format(tripVolume / tripCount)
                : "-"
            }
          />
          <KpiTile
            label={
              {
                vendor: t.drilldownProvinceCount,
                province: t.drilldownVendorCount,
                factory: t.drilldownFactoryVendorCount,
                material: t.drilldownMaterialVendorCount,
              }[kind]
            }
            tone="danger"
            value={integerFormatter.format(breakdown.length)}
          />
        </div>
        <div className="grid min-w-0 grid-cols-1 gap-5 2xl:grid-cols-2">
          <section className="min-w-0 rounded-xl border border-separator/70 p-3">
            <h4 className="mb-2 text-sm font-bold text-foreground">
              {
                {
                  vendor: t.drilldownByProvince,
                  province: t.drilldownByVendor(breakdownLimit),
                  factory: t.drilldownByFactoryVendor(breakdownLimit),
                  material: t.drilldownByMaterialVendor(breakdownLimit),
                }[kind]
              }
            </h4>
            {breakdown.length > 0 ? (
              <ThemedRankedBarChart
                key={`${kind}-${selected.key}`}
                height={Math.min(breakdown.length, breakdownLimit) * 40 + 90}
                items={breakdown.map((row) => ({
                  name: row.name,
                  value: row.totalVolumeTon,
                }))}
                labelWidth={kind === "vendor" ? 160 : 220}
                maxItems={breakdownLimit}
                valueSuffix={dictionary.charts.tonSuffix}
                xAxisTitle={tonUnit}
              />
            ) : (
              this.renderEmpty()
            )}
          </section>
          <section className="min-w-0 rounded-xl border border-separator/70 p-3">
            <h4 className="mb-2 text-sm font-bold text-foreground">
              {t.drilldownTripsByMonth}
            </h4>
            {trips.length > 0 ? (
              <ThemedColumnChart
                key={`${kind}-${selected.key}`}
                categories={trips.map((row) =>
                  formatMonthLabel(row.month, language),
                )}
                height={320}
                series={[
                  {
                    name: t.drilldownTrips,
                    data: trips.map((row) => row.trips),
                  },
                ]}
                valueSuffix={t.tripSuffix}
                yAxisTitle={t.tripUnit}
              />
            ) : (
              this.renderEmpty()
            )}
          </section>
        </div>
      </div>
    );
  }

  private renderEmpty() {
    const t = getDictionary(this.props.language).pages.topVendors;

    return (
      <div className="grid min-h-[200px] place-items-center rounded-md border border-dashed border-separator bg-surface-secondary text-sm font-semibold text-muted">
        {t.drilldownNoData}
      </div>
    );
  }

  render() {
    const { language, topLimit } = this.props;
    const t = getDictionary(language).pages.topVendors;

    return (
      <Panel>
        <PanelHeader
          actions={this.renderKindSwitch()}
          description={t.drilldownDescription}
          title={
            {
              vendor: t.pieVendorTitle(topLimit),
              province: t.pieProvinceTitle(topLimit),
              factory: t.pieFactoryTitle,
              material: t.pieMaterialTitle,
            }[this.state.kind]
          }
        />
        <div className="grid min-w-0 grid-cols-1 gap-5 lg:grid-cols-[minmax(280px,380px)_minmax(0,1fr)]">
          {this.renderList()}
          <div className="min-w-0 border-t border-separator/60 pt-5 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-5">
            {this.renderDetail()}
          </div>
        </div>
      </Panel>
    );
  }
}
