"use client";

import type { MaterialDrcSummaryModel } from "@/src/core/models/quality";
import type { LanguageMode } from "@/src/lib/navigation";

import { Component, createRef } from "react";
import Highcharts from "highcharts";

import {
  DrcBreakdown,
  type EntitySummary,
} from "@/src/components/pages/drc/breakdown";
import { DrcSummary } from "@/src/core/domain/drc";
import { ThemedRankedBarChart } from "@/src/components/charts/rankedBar";
import { Panel, PanelHeader } from "@/src/components/layout/panel";
import { getDictionary } from "@/src/i18n/dictionary";
import { sameProps } from "@/src/lib/sameProps";

type DrcBreakdownExplorerProps = {
  data: MaterialDrcSummaryModel[];
  title: string;
  description?: string;
  language: LanguageMode;
  // e.g. "Click a vendor in the chart to see its breakdown by rubber type"
  selectHint: string;
  // Caption above the bar chart, e.g. "Average %DRC by rubber type"
  breakdownLabel?: string;
};

type DrcBreakdownExplorerState = {
  selectedName: string | null;
};

// Shows %DRC by entity on a shared 0-100 scale, and breaks the selected one
// down by material or factory.
export class DrcBreakdownExplorer extends Component<
  DrcBreakdownExplorerProps,
  DrcBreakdownExplorerState
> {
  private chart?: Highcharts.Chart;
  private containerRef = createRef<HTMLDivElement>();
  private mounted = false;

  state: DrcBreakdownExplorerState = {
    selectedName: null,
  };

  componentDidMount() {
    this.mounted = true;
    this.renderChart();
  }

  componentDidUpdate(previousProps: object, previousState: unknown) {
    // Only for a new pick or new data: the same again would redraw it.
    if (previousState !== this.state || !sameProps(previousProps, this.props)) {
      this.renderChart();
    }
  }

  componentWillUnmount() {
    this.mounted = false;
    this.destroyChart();
  }

  private getSelected(summaries: EntitySummary[]) {
    const selected = summaries.find(
      (item) => item.name === this.state.selectedName,
    );

    return selected ?? summaries[0];
  }

  private handleSelect = (name: string) => {
    if (name !== this.state.selectedName) {
      this.setState({ selectedName: name });
    }
  };

  private renderChart() {
    const container = this.containerRef.current;
    const summaries = DrcSummary.summarizeByEntity(this.props.data);

    if (!this.mounted || !container || summaries.length === 0) {
      return;
    }

    this.destroyChart();
    container.replaceChildren();

    this.chart = Highcharts.chart(
      container,
      DrcBreakdown.buildBarOptions(
        summaries,
        this.getSelected(summaries)?.name,
        this.handleSelect,
        getDictionary(this.props.language).drcBreakdown.barSeriesName,
        getDictionary(this.props.language).charts.tonUnit,
      ),
    );
  }

  private destroyChart() {
    const chart = this.chart;

    this.chart = undefined;

    if (!chart || !chart.renderer) {
      return;
    }

    try {
      chart.destroy();
    } catch {
      // Highcharts can throw while tearing down a partially updated chart.
    }
  }

  render() {
    const summaries = DrcSummary.summarizeByEntity(this.props.data);
    const selected = this.getSelected(summaries);

    const t = getDictionary(this.props.language).drcBreakdown;

    if (summaries.length === 0) {
      return (
        <Panel>
          <PanelHeader
            description={this.props.description}
            title={this.props.title}
          />
          <div className="grid min-h-[14.4444rem] place-items-center rounded-md border border-dashed border-separator bg-surface-secondary text-sm font-semibold text-muted">
            {t.noData}
          </div>
        </Panel>
      );
    }

    const materials = [...(selected?.materials ?? [])].sort(
      (first, second) => second.averageDrc - first.averageDrc,
    );

    return (
      <Panel>
        <PanelHeader
          description={this.props.description}
          title={this.props.title}
        />
        <div className="grid min-w-0 grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="min-w-0">
            <p className="mb-1 text-sm text-muted">{this.props.selectHint}</p>
            <p className="mb-1 text-xs text-muted">{t.barScaleHint}</p>
            <div ref={this.containerRef} className="min-w-0" />
          </div>
          <div className="flex min-w-0 flex-col gap-3">
            <div className="flex items-baseline justify-between gap-2 border-b border-separator pb-2">
              <p className="min-w-0 truncate text-base font-bold text-foreground">
                {selected?.name}
              </p>
              <span className="shrink-0 text-lg font-extrabold text-accent">
                {selected ? DrcBreakdown.format(selected.averageDrc) : "-"}
              </span>
            </div>
            <p className="text-sm text-muted">
              {this.props.breakdownLabel ?? t.defaultBreakdownLabel}
            </p>
            <ThemedRankedBarChart
              key={selected?.name}
              height={Math.max(220, materials.length * 46 + 100)}
              items={materials.map((item) => ({
                name: item.materialDescription,
                value: item.averageDrc,
              }))}
              labelWidth={200}
              language={this.props.language}
              maxValue={100}
              valueSuffix="%"
              xAxisTitle="%DRC"
            />
          </div>
        </div>
      </Panel>
    );
  }
}
