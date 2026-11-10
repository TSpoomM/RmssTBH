"use client";

import type {
  DrcDimension,
  DrcDrilldownModel,
} from "@/src/core/models/dashboard/drcDrilldown.model";
import type { MaterialDrcSummaryModel } from "@/src/core/models/dashboard/qualityRisk.model";
import type { LanguageMode } from "@/src/lib/navigation";

import { Component, createRef } from "react";

import { DrcPieCard } from "@/src/components/drc/drcPieCard";
import { ThemedLineChart } from "@/src/components/charts/lineChart";
import { ThemedRankedBarChart } from "@/src/components/charts/rankedBarChart";
import { KpiTile } from "@/src/components/layout/kpiTile";
import { Panel, PanelHeader } from "@/src/components/layout/panel";
import { Select } from "@/src/components/ui/select";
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
  overallMonthly: Map<string, number>;
  overallDrc: number | null;
  totalVolumeTon: number;
};

type DrcExplorerState = {
  dimension: DrcDimension;
  // The selected entity's name; the largest one when unset or gone.
  selectedName: string | null;
};

const signedFormatter = new Intl.NumberFormat("th-TH", {
  maximumFractionDigits: 2,
  minimumFractionDigits: 2,
  signDisplay: "exceptZero",
});

// The %DRC pies, and a drilldown into the entity picked in any of them: how
// far it sits from the overall %DRC, which rubber types and months drive
// that, and where its rubber comes from (or who supplies it).
export class DrcExplorer extends Component<DrcExplorerProps, DrcExplorerState> {
  state: DrcExplorerState = { dimension: "vendor", selectedName: null };

  private panelRef = createRef<HTMLDivElement>();

  private getPie(dimension: DrcDimension) {
    return this.props.pies.find((pie) => pie.dimension === dimension);
  }

  // Largest first, as the pie slices.
  private getEntities(dimension: DrcDimension) {
    return DrcSummary.summarizeByEntity(
      this.getPie(dimension)?.data ?? [],
    ).sort((first, second) => second.totalVolumeTon - first.totalVolumeTon);
  }

  private getSelected(entities: EntitySummary[]) {
    return (
      entities.find((entity) => entity.name === this.state.selectedName) ??
      entities[0]
    );
  }

  private handlePieSelect(dimension: DrcDimension, name: string) {
    this.setState({ dimension, selectedName: name });
    this.panelRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  }

  private getDimensionLabel(dimension: DrcDimension) {
    const t = getDictionary(this.props.language).pages.drc;

    return {
      vendor: t.dimensionVendor,
      factory: t.dimensionFactory,
      material: t.dimensionMaterial,
      province: t.dimensionProvince,
      district: t.dimensionDistrict,
      subdistrict: t.dimensionSubdistrict,
    }[dimension];
  }

  private renderEmpty() {
    const t = getDictionary(this.props.language).pages.drc;

    return (
      <div className="grid min-h-[200px] place-items-center rounded-md border border-dashed border-separator bg-surface-secondary text-sm font-semibold text-muted">
        {t.noData}
      </div>
    );
  }

  private renderKpis(selected: EntitySummary) {
    const { language, overallDrc, totalVolumeTon } = this.props;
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
      <div className="grid min-w-0 grid-cols-2 gap-3 xl:grid-cols-4">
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
          detail={t.kpiVolumeShare(
            percentFormatter.format(
              totalVolumeTon > 0
                ? (selected.totalVolumeTon / totalVolumeTon) * 100
                : 0,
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
    const { language, months, overallMonthly } = this.props;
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

    return (
      <>
        <div className="grid min-w-0 grid-cols-1 gap-5 xl:grid-cols-2">
          <div className="min-w-0">
            <p className="mb-2 text-sm font-bold text-foreground">
              {dimension === "material" ? t.byFactoryChart : t.byMaterialChart}
            </p>
            <ThemedRankedBarChart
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
          </div>
          <div className="min-w-0">
            <p className="mb-2 text-sm font-bold text-foreground">
              {t.monthlyChart}
            </p>
            {monthly.size > 0 ? (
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
                  {
                    name: t.overallSeries,
                    data: months.map(
                      (month) => overallMonthly.get(month) ?? null,
                    ),
                    color: "var(--muted)",
                    dashed: true,
                  },
                ]}
                valueSuffix="%"
                yAxisTitle="%DRC"
              />
            ) : (
              this.renderEmpty()
            )}
          </div>
        </div>
        <div className="min-w-0">
          <p className="mb-2 text-sm font-bold text-foreground">
            {dimension === "vendor"
              ? t.partnerProvinceChart
              : t.partnerVendorChart}
          </p>
          {partners.length > 0 ? (
            <ThemedRankedBarChart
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
        </div>
      </>
    );
  }

  private renderDrilldown() {
    const { language, pies } = this.props;
    const { dimension } = this.state;
    const t = getDictionary(language).pages.drc;
    const entities = this.getEntities(dimension);
    const selected = this.getSelected(entities);

    return (
      <div ref={this.panelRef} className="min-w-0 scroll-mt-20">
        <Panel>
          <PanelHeader
            actions={
              <div className="flex min-w-0 flex-wrap items-end gap-2">
                <Select
                  bordered
                  borderColor="separator"
                  className="min-w-36 sm:w-40"
                  label={t.drilldownDimension}
                  options={pies.map((pie) => ({
                    id: pie.dimension,
                    label: this.getDimensionLabel(pie.dimension),
                  }))}
                  selectedKey={dimension}
                  triggerClassName="bg-field-background"
                  onSelectionChange={(key) =>
                    this.setState({
                      dimension: key as DrcDimension,
                      selectedName: null,
                    })
                  }
                />
                <Select
                  bordered
                  borderColor="separator"
                  className="min-w-48 sm:w-72"
                  label={t.drilldownEntity}
                  options={entities.map((entity, index) => ({
                    id: entity.name,
                    label: `${index + 1}. ${entity.name}`,
                    textValue: entity.name,
                  }))}
                  selectedKey={selected?.name}
                  triggerClassName="bg-field-background"
                  onSelectionChange={(name) =>
                    this.setState({ selectedName: name })
                  }
                />
              </div>
            }
            description={t.drilldownDescription}
            title={t.drilldownTitle(selected?.name ?? "-")}
          />
          {selected ? (
            <div className="flex min-w-0 flex-col gap-5">
              {this.renderKpis(selected)}
              {this.renderCharts(selected)}
            </div>
          ) : (
            this.renderEmpty()
          )}
        </Panel>
      </div>
    );
  }

  render() {
    const { language, pies } = this.props;
    const t = getDictionary(language).pages.drc;
    const selectedName = this.getSelected(
      this.getEntities(this.state.dimension),
    )?.name;

    return (
      <>
        <div className="grid min-w-0 grid-cols-1 gap-5 xl:grid-cols-2">
          {pies.map((pie) => (
            <DrcPieCard
              key={pie.dimension}
              data={pie.data}
              description={`${pie.description} · ${t.pieSelectHint}`}
              language={language}
              selectedName={
                pie.dimension === this.state.dimension
                  ? selectedName
                  : undefined
              }
              title={pie.title}
              onSelect={(name) => this.handlePieSelect(pie.dimension, name)}
            />
          ))}
        </div>
        {this.renderDrilldown()}
      </>
    );
  }
}
