"use client";

import type { EntitySummary } from "@/src/core/domain/drc";
import type { DrcDimension, DrcDrilldownModel } from "@/src/core/models/drc";
import type { LanguageMode } from "@/src/lib/navigation";
import type { MonthlyView } from "@/src/components/pages/drc/monthlyTable";

import { Component } from "react";

import { ThemedLineChart } from "@/src/components/charts/line";
import { ThemedRankedBarChart } from "@/src/components/charts/rankedBar";
import { rankedBarHeight } from "@/src/components/charts/theme";
import { DrcNoData } from "@/src/components/pages/drc/format";
import {
  DrcMonthlyTable,
  MonthlyViewSwitch,
} from "@/src/components/pages/drc/monthlyTable";
import { getDictionary } from "@/src/i18n/dictionary";
import { formatMonthLabel } from "@/src/lib/chartData";
import { integerFormatter, percentFormatter } from "@/src/lib/formatters";

type DrcEntityChartsProps = {
  language: LanguageMode;
  months: string[];
  dimension: DrcDimension;
  selected: EntitySummary;
  drilldown: DrcDrilldownModel;
  monthlyView: MonthlyView;
  onMonthlyViewChange: (view: MonthlyView) => void;
};

/**
 * What drives the selected entity's %DRC: its rubber types (or factories),
 * its months against its own average, and where its rubber comes from (or
 * who supplies it).
 */
export class DrcEntityCharts extends Component<DrcEntityChartsProps> {
  render() {
    const { dimension, drilldown, language, months, selected } = this.props;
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
    const ownMonths = drilldown.monthly.filter(
      (row) => row.name === selected.name,
    );
    const monthly = new Map(
      ownMonths.map((row) => [row.month, row.averageDrc]),
    );
    const partners = drilldown.partners.filter(
      (row) => row.name === selected.name,
    );
    const withVolume = (name: string, volumeTon: number) =>
      `${name} (${integerFormatter.format(volumeTon)} ${tonUnit})`;
    // The composition bars and the monthly line sit side by side: one
    // height for both, set by the longer bar list.
    const pairHeight = rankedBarHeight(selected.materials.length);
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
              key={chartKey}
              dots
              height={pairHeight}
              items={selected.materials.map((item) => ({
                name: withVolume(item.materialDescription, item.totalVolumeTon),
                value: item.averageDrc,
              }))}
              labelWidth={240}
              language={language}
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
              <MonthlyViewSwitch
                language={language}
                value={this.props.monthlyView}
                onChange={this.props.onMonthlyViewChange}
              />
            </div>
            {monthly.size === 0 ? (
              <DrcNoData language={language} />
            ) : this.props.monthlyView === "table" ? (
              <DrcMonthlyTable
                language={language}
                monthly={ownMonths}
                months={months}
                selected={selected}
                trips={drilldown.trips.filter(
                  (row) => row.name === selected.name,
                )}
              />
            ) : (
              // Each month against the selected one's own average over the
              // period, drawn as a straight line.
              <ThemedLineChart
                key={chartKey}
                categories={months.map((month) =>
                  formatMonthLabel(month, language),
                )}
                height={pairHeight}
                language={language}
                plotLines={averageLine}
                series={[
                  {
                    name: selected.name,
                    data: months.map((month) => monthly.get(month) ?? null),
                  },
                ]}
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
              key={chartKey}
              dots
              keepOrder
              height={rankedBarHeight(partners.length, 0)}
              items={partners.map((row) => ({
                name: withVolume(row.partnerName, row.totalVolumeTon),
                value: row.averageDrc,
              }))}
              labelWidth={dimension === "vendor" ? 240 : 340}
              language={language}
              maxValue={100}
              plotLines={averageLine}
              valueSuffix="%"
              xAxisTitle="%DRC"
            />
          ) : (
            <DrcNoData language={language} />
          )}
        </section>
      </>
    );
  }
}
