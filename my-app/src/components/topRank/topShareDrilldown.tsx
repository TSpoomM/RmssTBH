"use client";

import type { ShareDrilldownModel } from "@/src/core/models/dashboard/shareDrilldown.model";
import type { LanguageMode } from "@/src/lib/navigation";

import { Component } from "react";
import clsx from "clsx";
import { MapPin, Store } from "lucide-react";

import { ThemedColumnChart } from "@/src/components/charts/columnChart";
import { ThemedPieChart } from "@/src/components/charts/pieChart";
import { ThemedRankedBarChart } from "@/src/components/charts/rankedBarChart";
import { KpiTile } from "@/src/components/layout/kpiTile";
import { Panel, PanelHeader } from "@/src/components/layout/panel";
import { Select } from "@/src/components/ui/select";
import { getDictionary } from "@/src/i18n/dictionary";
import { formatMonthLabel } from "@/src/lib/chartData";
import { integerFormatter } from "@/src/lib/formatters";

type ShareKind = "vendor" | "province";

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
  vendorDrilldown: ShareDrilldownModel;
  provinceDrilldown: ShareDrilldownModel;
};

type TopShareDrilldownState = {
  kind: ShareKind;
  // The selected owner's key; the #1 owner when unset or gone.
  selectedKey: string | null;
};

// A province's vendors can run into the hundreds; show the biggest only.
const vendorBreakdownLimit = 10;

// The Top N vendor and province share pies; clicking a slice (or picking one
// from the list) shows where that vendor's rubber comes from, or who delivers
// from that province, and how many deliveries were made each month.
export class TopShareDrilldown extends Component<
  TopShareDrilldownProps,
  TopShareDrilldownState
> {
  state: TopShareDrilldownState = { kind: "vendor", selectedKey: null };

  private getOwners(kind: ShareKind) {
    return kind === "vendor" ? this.props.vendors : this.props.provinces;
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

  private renderPie(kind: ShareKind) {
    const { language, topLimit, totalVolumeTon } = this.props;
    const dictionary = getDictionary(language);
    const t = dictionary.pages.topVendors;
    const owners = this.getOwners(kind);
    const others = Math.max(
      0,
      totalVolumeTon -
        owners.reduce((sum, owner) => sum + owner.totalVolumeTon, 0),
    );
    const selected = this.state.kind === kind ? this.getSelected() : undefined;
    const selectedIndex = selected ? owners.indexOf(selected) : undefined;

    return (
      <Panel>
        <PanelHeader
          description={
            kind === "vendor"
              ? t.pieVendorDescription(topLimit)
              : t.pieProvinceDescription(topLimit)
          }
          title={
            kind === "vendor"
              ? t.pieVendorTitle(topLimit)
              : t.pieProvinceTitle(topLimit)
          }
        />
        <ThemedPieChart
          height={Math.max(440, topLimit * 28)}
          language={language}
          selectedIndex={selectedIndex}
          slices={[
            ...owners.map((owner) => ({
              name: owner.name,
              value: owner.totalVolumeTon,
            })),
            ...(others > 0
              ? [
                  {
                    color: "var(--surface-tertiary)",
                    name:
                      kind === "vendor"
                        ? t.pieVendorOthers
                        : t.pieProvinceOthers,
                    value: others,
                  },
                ]
              : []),
          ]}
          valueSuffix={dictionary.charts.tonSuffix}
          onSliceClick={(index) => {
            const owner = owners[index];

            // The "others" slice has nothing to drill into.
            if (owner) {
              this.select(kind, owner.key);
            }
          }}
        />
      </Panel>
    );
  }

  private renderKindSwitch() {
    const t = getDictionary(this.props.language).pages.topVendors;
    const options = [
      { id: "vendor" as const, label: t.drilldownModeVendor, icon: Store },
      { id: "province" as const, label: t.drilldownModeProvince, icon: MapPin },
    ];

    return (
      <div
        aria-label={t.drilldownModeLabel}
        className="inline-flex rounded-xl border border-separator bg-surface-secondary p-1"
        role="group"
      >
        {options.map((option) => {
          const isActive = this.state.kind === option.id;
          const Icon = option.icon;

          return (
            <button
              key={option.id}
              aria-pressed={isActive}
              className={clsx(
                "inline-flex h-9 items-center gap-2 rounded-lg px-4 text-sm font-bold transition-colors",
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

  private renderDetail() {
    const { language } = this.props;
    const { kind } = this.state;
    const dictionary = getDictionary(language);
    const t = dictionary.pages.topVendors;
    const owners = this.getOwners(kind);
    const selected = this.getSelected();
    const drilldown =
      kind === "vendor"
        ? this.props.vendorDrilldown
        : this.props.provinceDrilldown;
    const breakdown = drilldown.breakdown.filter(
      (row) => row.ownerKey === selected?.key,
    );
    const trips = drilldown.trips.filter(
      (row) => row.ownerKey === selected?.key,
    );
    const tripCount = trips.reduce((sum, row) => sum + row.trips, 0);
    const tripVolume = trips.reduce((sum, row) => sum + row.totalVolumeTon, 0);
    const tonUnit = dictionary.charts.tonUnit;

    return (
      <Panel>
        <PanelHeader
          actions={
            <div className="flex min-w-0 flex-wrap items-end gap-2">
              {this.renderKindSwitch()}
              <Select
                bordered
                borderColor="separator"
                className="min-w-48 sm:w-72"
                label={t.drilldownSelectLabel}
                options={owners.map((owner, index) => ({
                  id: owner.key,
                  label: `${index + 1}. ${owner.name}`,
                  textValue: owner.name,
                }))}
                selectedKey={selected?.key}
                triggerClassName="bg-field-background"
                onSelectionChange={(key) => this.select(kind, key)}
              />
            </div>
          }
          description={t.drilldownDescription}
          title={t.drilldownTitle(selected?.name ?? "-")}
        />
        {selected ? (
          <div className="flex min-w-0 flex-col gap-5">
            <div className="grid min-w-0 grid-cols-2 gap-3 xl:grid-cols-4">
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
                  kind === "vendor"
                    ? t.drilldownProvinceCount
                    : t.drilldownVendorCount
                }
                tone="danger"
                value={integerFormatter.format(breakdown.length)}
              />
            </div>
            <div className="grid min-w-0 grid-cols-1 gap-5 xl:grid-cols-2">
              <div className="min-w-0">
                <p className="mb-2 text-sm font-bold text-foreground">
                  {kind === "vendor"
                    ? t.drilldownByProvince
                    : t.drilldownByVendor(vendorBreakdownLimit)}
                </p>
                {breakdown.length > 0 ? (
                  <ThemedRankedBarChart
                    key={`${kind}-${selected.key}`}
                    height={
                      Math.min(breakdown.length, vendorBreakdownLimit) * 46 +
                      100
                    }
                    items={breakdown.map((row) => ({
                      name: row.name,
                      value: row.totalVolumeTon,
                    }))}
                    labelWidth={kind === "vendor" ? 180 : 260}
                    maxItems={vendorBreakdownLimit}
                    valueSuffix={dictionary.charts.tonSuffix}
                    xAxisTitle={tonUnit}
                  />
                ) : (
                  this.renderEmpty()
                )}
              </div>
              <div className="min-w-0">
                <p className="mb-2 text-sm font-bold text-foreground">
                  {t.drilldownTripsByMonth}
                </p>
                {trips.length > 0 ? (
                  <ThemedColumnChart
                    key={`${kind}-${selected.key}`}
                    categories={trips.map((row) =>
                      formatMonthLabel(row.month, language),
                    )}
                    height={360}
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
              </div>
            </div>
          </div>
        ) : (
          this.renderEmpty()
        )}
      </Panel>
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
    return (
      <>
        <div className="grid min-w-0 grid-cols-1 gap-5 xl:grid-cols-2">
          {this.renderPie("vendor")}
          {this.renderPie("province")}
        </div>
        {this.renderDetail()}
      </>
    );
  }
}
