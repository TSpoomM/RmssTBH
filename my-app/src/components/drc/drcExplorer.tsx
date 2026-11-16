"use client";

import type {
  DrcDimension,
  DrcDrilldownModel,
} from "@/src/core/models/dashboard/drcDrilldown.model";
import type { MaterialDrcSummaryModel } from "@/src/core/models/dashboard/qualityRisk.model";
import type { LanguageMode } from "@/src/lib/navigation";

import { Component } from "react";
import clsx from "clsx";
import {
  Factory,
  Globe,
  Map as MapIcon,
  MapPin,
  Package,
  ChartLine,
  Signpost,
  Store,
  Table2,
} from "lucide-react";

import { ThemedLineChart } from "@/src/components/charts/lineChart";
import { ThemedRankedBarChart } from "@/src/components/charts/rankedBarChart";
import { KpiTile } from "@/src/components/layout/kpiTile";
import { Panel, PanelHeader } from "@/src/components/layout/panel";
import { MaterialLabel } from "@/src/components/ui/materialLabel";
import { DrcSummary, type EntitySummary } from "@/src/core/domain/drcSummary";
import { getDictionary } from "@/src/i18n/dictionary";
import { formatMonthLabel } from "@/src/lib/chartData";
import { integerFormatter, percentFormatter } from "@/src/lib/formatters";

export type DrcPie = {
  dimension: DrcDimension;
  title: string;
  description: string;
  data: MaterialDrcSummaryModel[];
};

type DrcExplorerProps = {
  language: LanguageMode;
  pies: DrcPie[];
  drilldowns: Record<DrcDimension, DrcDrilldownModel>;
  months: string[];
  // Volume-weighted %DRC of everything, per month and for the whole period.
  overallDrc: number | null;
  totalVolumeTon: number;
};

type DrcExplorerState = {
  dimension: DrcDimension;
  // The selected entity's name; the highest %DRC when unset or gone.
  selectedName: string | null;
  // The monthly %DRC as a line chart, or as a table with volumes and deliveries.
  monthlyView: "chart" | "table";
};

const dimensionIcons = {
  vendor: Store,
  factory: Factory,
  material: Package,
  region: Globe,
  province: MapPin,
  district: MapIcon,
  subdistrict: Signpost,
};

const signedFormatter = new Intl.NumberFormat("th-TH", {
  maximumFractionDigits: 2,
  minimumFractionDigits: 2,
  signDisplay: "exceptZero",
});

// The vendors, factories, rubber types or areas as a list by volume with
// their %DRC; picking one shows, beside the list, how far it sits from the
// overall %DRC, which rubber types and months drive that, and where its
// rubber comes from (or who supplies it). Laid out like the Top Rank
// drilldown.
export class DrcExplorer extends Component<DrcExplorerProps, DrcExplorerState> {
  state: DrcExplorerState = {
    dimension: "vendor",
    selectedName: null,
    monthlyView: "chart",
  };

  private getPie(dimension: DrcDimension) {
    return this.props.pies.find((pie) => pie.dimension === dimension);
  }

  // Highest %DRC first; the larger one first on a tie.
  private getEntities(dimension: DrcDimension) {
    return DrcSummary.summarizeByEntity(
      this.getPie(dimension)?.data ?? [],
    ).sort(
      (first, second) =>
        second.averageDrc - first.averageDrc ||
        second.totalVolumeTon - first.totalVolumeTon,
    );
  }

  private getTrips(selected: EntitySummary) {
    return this.props.drilldowns[this.state.dimension].trips.filter(
      (row) => row.name === selected.name,
    );
  }

  private getSelected(entities: EntitySummary[]) {
    return (
      entities.find((entity) => entity.name === this.state.selectedName) ??
      entities[0]
    );
  }

  private getDimensionLabel(dimension: DrcDimension) {
    const t = getDictionary(this.props.language).pages.drc;

    return {
      vendor: t.dimensionVendor,
      factory: t.dimensionFactory,
      material: t.dimensionMaterial,
      region: t.dimensionRegion,
      province: t.dimensionProvince,
      district: t.dimensionDistrict,
      subdistrict: t.dimensionSubdistrict,
    }[dimension];
  }

  private volumeShare(volumeTon: number) {
    const { totalVolumeTon } = this.props;

    return percentFormatter.format(
      totalVolumeTon > 0 ? (volumeTon / totalVolumeTon) * 100 : 0,
    );
  }

  // Above the overall %DRC reads as good, below as a warning.
  private drcTone(averageDrc: number) {
    const { overallDrc } = this.props;

    if (overallDrc === null) return "text-foreground";

    return averageDrc >= overallDrc ? "text-success" : "text-warning";
  }

  private renderEmpty() {
    const t = getDictionary(this.props.language).pages.drc;

    return (
      <div className="grid min-h-[200px] place-items-center rounded-md border border-dashed border-separator bg-surface-secondary text-sm font-semibold text-muted">
        {t.noData}
      </div>
    );
  }

  private renderDimensionSwitch() {
    const t = getDictionary(this.props.language).pages.drc;

    return (
      <div
        aria-label={t.drilldownDimension}
        className="inline-flex w-max max-w-full flex-wrap rounded-xl border border-separator bg-surface-secondary p-1"
        role="group"
      >
        {this.props.pies.map(({ dimension }) => {
          const isActive = this.state.dimension === dimension;
          const Icon = dimensionIcons[dimension];

          return (
            <button
              key={dimension}
              aria-pressed={isActive}
              className={clsx(
                "inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-sm font-bold transition-colors",
                isActive
                  ? "bg-accent text-accent-foreground shadow-sm"
                  : "text-muted hover:bg-accent-soft hover:text-accent",
              )}
              type="button"
              onClick={() => this.setState({ dimension, selectedName: null })}
            >
              <Icon size={16} strokeWidth={2.3} />
              {this.getDimensionLabel(dimension)}
            </button>
          );
        })}
      </div>
    );
  }

  // Each entity with its %DRC; the bars show its volume relative to the
  // largest one.
  private renderList(entities: EntitySummary[], selected: EntitySummary) {
    const { language } = this.props;
    const tonUnit = getDictionary(language).charts.tonUnit;
    const largest = Math.max(
      ...entities.map((entity) => entity.totalVolumeTon),
      0,
    );

    return (
      // Kept in view beside the taller detail while it scrolls.
      <ul
        aria-label={this.getDimensionLabel(this.state.dimension)}
        className="-mx-1 flex max-h-96 min-w-0 flex-col gap-1 overflow-y-auto px-1 lg:sticky lg:top-4 lg:max-h-[calc(100vh-8rem)] lg:self-start"
      >
        {entities.map((entity, index) => {
          const isSelected = entity === selected;

          return (
            <li key={entity.name}>
              <button
                aria-current={isSelected ? "true" : undefined}
                className={clsx(
                  "flex w-full flex-col gap-1.5 rounded-xl border px-3 py-2.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent",
                  isSelected
                    ? "border-accent bg-accent-soft"
                    : "border-transparent hover:border-separator hover:bg-surface-secondary",
                )}
                type="button"
                onClick={() => this.setState({ selectedName: entity.name })}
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
                      this.drcTone(entity.averageDrc),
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
              </button>
            </li>
          );
        })}
      </ul>
    );
  }

  private renderKpis(selected: EntitySummary) {
    const { language, overallDrc } = this.props;
    const dictionary = getDictionary(language);
    const t = dictionary.pages.drc;
    const monthly = this.props.drilldowns[this.state.dimension].monthly.filter(
      (row) => row.name === selected.name,
    );
    const best = monthly.reduce<(typeof monthly)[number] | undefined>(
      (top, row) => (!top || row.averageDrc > top.averageDrc ? row : top),
      undefined,
    );
    const worst = monthly.reduce<(typeof monthly)[number] | undefined>(
      (low, row) => (!low || row.averageDrc < low.averageDrc ? row : low),
      undefined,
    );
    const diff = overallDrc === null ? null : selected.averageDrc - overallDrc;

    return (
      <div className="grid min-w-0 grid-cols-2 gap-3 2xl:grid-cols-4">
        <KpiTile
          detail={
            diff === null
              ? undefined
              : t.kpiVsOverall(signedFormatter.format(diff))
          }
          label={t.kpiEntityDrc}
          tone={diff !== null && diff < 0 ? "warning" : "success"}
          unit="%"
          value={percentFormatter.format(selected.averageDrc)}
        />
        <KpiTile
          detail={t.kpiVolumeShare(this.volumeShare(selected.totalVolumeTon))}
          hint={t.kpiTrips(
            integerFormatter.format(
              this.getTrips(selected).reduce((sum, row) => sum + row.trips, 0),
            ),
          )}
          label={t.kpiEntityVolume}
          unit={dictionary.charts.tonUnit}
          value={integerFormatter.format(selected.totalVolumeTon)}
        />
        <KpiTile
          hint={best ? formatMonthLabel(best.month, language) : undefined}
          label={t.kpiBestMonth}
          tone="success"
          unit={best ? "%" : undefined}
          value={best ? percentFormatter.format(best.averageDrc) : "-"}
        />
        <KpiTile
          hint={worst ? formatMonthLabel(worst.month, language) : undefined}
          label={t.kpiWorstMonth}
          tone="danger"
          unit={worst ? "%" : undefined}
          value={worst ? percentFormatter.format(worst.averageDrc) : "-"}
        />
      </div>
    );
  }

  private renderCharts(selected: EntitySummary) {
    const { language, months } = this.props;
    const { dimension } = this.state;
    const dictionary = getDictionary(language);
    const t = dictionary.pages.drc;
    const tonUnit = dictionary.charts.tonUnit;
    const chartKey = `${dimension}-${selected.name}`;
    const averageLine = [
      {
        value: selected.averageDrc,
        label: t.averageLine(percentFormatter.format(selected.averageDrc)),
        color: "var(--accent)",
      },
    ];
    const monthly = new Map(
      this.props.drilldowns[dimension].monthly
        .filter((row) => row.name === selected.name)
        .map((row) => [row.month, row.averageDrc]),
    );
    const partners = this.props.drilldowns[dimension].partners.filter(
      (row) => row.name === selected.name,
    );
    const withVolume = (name: string, volumeTon: number) =>
      `${name} (${integerFormatter.format(volumeTon)} ${tonUnit})`;
    const section = "min-w-0 rounded-xl border border-separator/70 p-3";
    const heading = "mb-2 text-sm font-bold text-foreground";

    return (
      <>
        <div className="grid min-w-0 grid-cols-1 gap-5 2xl:grid-cols-2">
          <section className={section}>
            <h4 className={heading}>
              {dimension === "material" ? t.byFactoryChart : t.byMaterialChart}
            </h4>
            <ThemedRankedBarChart
              language={this.props.language}
              key={chartKey}
              height={Math.max(220, selected.materials.length * 46 + 100)}
              items={selected.materials.map((item) => ({
                name: withVolume(item.materialDescription, item.totalVolumeTon),
                value: item.averageDrc,
              }))}
              labelWidth={240}
              maxValue={100}
              plotLines={averageLine}
              valueSuffix="%"
              xAxisTitle="%DRC"
            />
          </section>
          <section className={section}>
            <div className="mb-2 flex items-start justify-between gap-2">
              <h4 className="text-sm font-bold text-foreground">
                {t.monthlyChart}
              </h4>
              {this.renderMonthlyViewSwitch()}
            </div>
            {monthly.size === 0 ? (
              this.renderEmpty()
            ) : this.state.monthlyView === "table" ? (
              this.renderMonthlyTable(selected)
            ) : (
              <ThemedLineChart
                key={chartKey}
                categories={months.map((month) =>
                  formatMonthLabel(month, language),
                )}
                height={340}
                language={language}
                series={[
                  {
                    name: selected.name,
                    data: months.map((month) => monthly.get(month) ?? null),
                  },
                ]}
                // The selected one's own average over the period, a straight
                // line each month is read against.
                plotLines={averageLine}
                valueSuffix="%"
                yAxisTitle="%DRC"
              />
            )}
          </section>
        </div>
        <section className={section}>
          <h4 className={heading}>
            {dimension === "vendor"
              ? t.partnerProvinceChart
              : t.partnerVendorChart}
          </h4>
          {partners.length > 0 ? (
            <ThemedRankedBarChart
              language={this.props.language}
              key={chartKey}
              keepOrder
              height={partners.length * 46 + 100}
              items={partners.map((row) => ({
                name: withVolume(row.partnerName, row.totalVolumeTon),
                value: row.averageDrc,
              }))}
              labelWidth={dimension === "vendor" ? 240 : 340}
              maxValue={100}
              plotLines={averageLine}
              valueSuffix="%"
              xAxisTitle="%DRC"
            />
          ) : (
            this.renderEmpty()
          )}
        </section>
      </>
    );
  }

  private renderMonthlyViewSwitch() {
    const t = getDictionary(this.props.language).pages.drc.monthlyView;
    const options = [
      { id: "chart" as const, Icon: ChartLine, label: t.chart },
      { id: "table" as const, Icon: Table2, label: t.table },
    ];

    return (
      <div
        aria-label={t.label}
        className="inline-flex shrink-0 rounded-lg border border-separator bg-surface-secondary/60 p-0.5"
        role="radiogroup"
      >
        {options.map(({ id, Icon, label }) => {
          const isActive = this.state.monthlyView === id;

          return (
            <button
              key={id}
              aria-checked={isActive}
              aria-label={label}
              className={clsx(
                "grid size-7 place-items-center rounded-md transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent",
                isActive
                  ? "bg-surface text-accent shadow-sm"
                  : "text-muted hover:text-foreground",
              )}
              role="radio"
              title={label}
              type="button"
              onClick={() => this.setState({ monthlyView: id })}
            >
              <Icon aria-hidden size={15} />
            </button>
          );
        })}
      </div>
    );
  }

  // Each month's %DRC and how far it sits from the period's average, with
  // the volume and the deliveries behind it, and the whole period last.
  private renderMonthlyTable(selected: EntitySummary) {
    const { language, months } = this.props;
    const t = getDictionary(language).pages.drc;
    const monthly = new Map(
      this.props.drilldowns[this.state.dimension].monthly
        .filter((row) => row.name === selected.name)
        .map((row) => [row.month, row]),
    );
    const trips = new Map(
      this.getTrips(selected).map((row) => [row.month, row.trips]),
    );
    const rows = months.filter(
      (month) => monthly.has(month) || trips.has(month),
    );
    const totalTrips = [...trips.values()].reduce(
      (sum, value) => sum + value,
      0,
    );
    const diffCell = (value: number | undefined) => {
      if (value === undefined) return "-";
      const diff = value - selected.averageDrc;

      return (
        <span className={diff < 0 ? "text-warning" : "text-success"}>
          {signedFormatter.format(diff)}
        </span>
      );
    };
    const cell = "px-3 py-2 text-right tabular-nums";
    const head = "px-3 py-2 text-right font-semibold";

    return (
      <div className="max-h-[340px] overflow-auto rounded-lg border border-separator/70">
        <table className="w-full min-w-[560px] text-sm">
          <thead className="sticky top-0 bg-surface-secondary text-xs text-muted">
            <tr>
              <th className="px-3 py-2 text-left font-semibold">
                {t.tableMonth}
              </th>
              <th className={head}>%DRC</th>
              <th className={head}>{t.tableDiff}</th>
              <th className={head}>{t.tableVolume}</th>
              <th className={head}>{t.tableTrips}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((month) => {
              const row = monthly.get(month);

              return (
                <tr key={month} className="border-t border-separator/60">
                  <td className="px-3 py-2 text-left font-medium">
                    {formatMonthLabel(month, language)}
                  </td>
                  <td className={clsx(cell, "font-semibold")}>
                    {row ? percentFormatter.format(row.averageDrc) : "-"}
                  </td>
                  <td className={cell}>{diffCell(row?.averageDrc)}</td>
                  <td className={cell}>
                    {row ? integerFormatter.format(row.totalVolumeTon) : "-"}
                  </td>
                  <td className={cell}>
                    {integerFormatter.format(trips.get(month) ?? 0)}
                  </td>
                </tr>
              );
            })}
          </tbody>
          <tfoot className="sticky bottom-0 bg-surface-secondary font-bold">
            <tr className="border-t border-separator">
              <td className="px-3 py-2 text-left">{t.tableTotal}</td>
              <td className={cell}>
                {percentFormatter.format(selected.averageDrc)}
              </td>
              <td className={cell}>-</td>
              <td className={cell}>
                {integerFormatter.format(selected.totalVolumeTon)}
              </td>
              <td className={cell}>{integerFormatter.format(totalTrips)}</td>
            </tr>
          </tfoot>
        </table>
      </div>
    );
  }

  private renderDetail(entities: EntitySummary[], selected: EntitySummary) {
    const t = getDictionary(this.props.language).pages.drc;
    const Icon = dimensionIcons[this.state.dimension];

    return (
      <div className="flex min-w-0 flex-col gap-5">
        <div className="flex min-w-0 items-center gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent">
            <Icon size={19} />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-muted">
              #{entities.indexOf(selected) + 1} ·{" "}
              {t.kpiVolumeShare(this.volumeShare(selected.totalVolumeTon))}
            </p>
            <h3
              className="truncate text-lg font-bold text-foreground"
              title={selected.name}
            >
              <MaterialLabel name={selected.name} />
            </h3>
          </div>
        </div>
        {this.renderKpis(selected)}
        {this.renderCharts(selected)}
      </div>
    );
  }

  render() {
    const { language } = this.props;
    const { dimension } = this.state;
    const t = getDictionary(language).pages.drc;
    const pie = this.getPie(dimension);
    const entities = this.getEntities(dimension);
    const selected = this.getSelected(entities);

    return (
      <Panel>
        <PanelHeader
          actions={this.renderDimensionSwitch()}
          description={pie ? `${pie.description} · ${t.listHint}` : t.listHint}
          title={pie?.title ?? "%DRC"}
        />
        {selected ? (
          <div className="grid min-w-0 grid-cols-1 gap-5 lg:grid-cols-[minmax(280px,380px)_minmax(0,1fr)]">
            {this.renderList(entities, selected)}
            <div className="min-w-0 border-t border-separator/60 pt-5 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-5">
              {this.renderDetail(entities, selected)}
            </div>
          </div>
        ) : (
          this.renderEmpty()
        )}
      </Panel>
    );
  }
}
