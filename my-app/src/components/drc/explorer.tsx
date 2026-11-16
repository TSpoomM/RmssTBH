"use client";

import type { DrcDimension, DrcDrilldownModel } from "@/src/core/models/drc";
import type { MaterialDrcSummaryModel } from "@/src/core/models/quality";
import type { LanguageMode } from "@/src/lib/navigation";
import type { MonthlyView } from "@/src/components/drc/monthlyTable";

import { Component } from "react";
import clsx from "clsx";
import {
  Factory,
  Globe,
  Map as MapIcon,
  MapPin,
  Package,
  Signpost,
  Store,
} from "lucide-react";

import { DrcEntityCharts } from "@/src/components/drc/entityCharts";
import { DrcEntityList } from "@/src/components/drc/entityList";
import { DrcNoData } from "@/src/components/drc/format";
import { KpiTile } from "@/src/components/layout/kpiTile";
import { Panel, PanelHeader } from "@/src/components/layout/panel";
import { MaterialLabel } from "@/src/components/ui/materialLabel";
import { DrcSummary, type EntitySummary } from "@/src/core/domain/drc";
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
  monthlyView: MonthlyView;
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
          // detail={
          //   diff === null
          //     ? undefined
          //     : {t.kpiVsOverall}t.kpiVsOverall(signedFormatter.format(diff))
          // }
          detail={t.kpiVsOverall}
          label={t.kpiEntityDrc}
          tone={diff !== null && diff < 0 ? "warning" : "success"}
          unit="%"
          value={percentFormatter.format(selected.averageDrc)}
        />
        <KpiTile
          // detail={t.kpiVolumeShare(this.volumeShare(selected.totalVolumeTon))}
          detail={t.kpiVolumeShare}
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
            {/* <p className="text-xs font-semibold text-muted">
              #{entities.indexOf(selected) + 1} ·{" "}
              {t.kpiVolumeShare(this.volumeShare(selected.totalVolumeTon))}
            </p> */}
            <p className="text-xs font-semibold text-muted">
              {t.kpiVolumeShare}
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
        <DrcEntityCharts
          dimension={this.state.dimension}
          drilldown={this.props.drilldowns[this.state.dimension]}
          language={this.props.language}
          monthlyView={this.state.monthlyView}
          months={this.props.months}
          selected={selected}
          onMonthlyViewChange={(monthlyView) => this.setState({ monthlyView })}
        />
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
            <DrcEntityList
              entities={entities}
              label={this.getDimensionLabel(dimension)}
              language={language}
              overallDrc={this.props.overallDrc}
              selected={selected}
              onSelect={(selectedName) => this.setState({ selectedName })}
            />
            <div className="min-w-0 border-t border-separator/60 pt-5 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-5">
              {this.renderDetail(entities, selected)}
            </div>
          </div>
        ) : (
          <DrcNoData language={language} />
        )}
      </Panel>
    );
  }
}
