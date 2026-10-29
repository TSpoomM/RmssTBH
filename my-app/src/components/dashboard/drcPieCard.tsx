"use client";

import { Component, createRef } from "react";
import Highcharts from "highcharts";
import { highchartsChartColors } from "@/src/components/charts/columnChart";
import { DrcBreakdown } from "@/src/components/dashboard/drcBreakdown";
import { DrcSummary } from "@/src/core/domain/drcSummary";
import { Panel, PanelHeader } from "@/src/components/layout/panel";
import type { MaterialDrcSummaryModel } from "@/src/core/models/dashboard/qualityRisk.model";
import { getDictionary } from "@/src/i18n/dictionary";
import type { LanguageMode } from "@/src/lib/navigation";
import { formatMaterialLabelMarkup } from "@/src/lib/materialLabel";
import { MaterialLabel } from "@/src/components/ui/materialLabel";

type DrcPieCardProps = {
  data: MaterialDrcSummaryModel[];
  description?: string;
  language: LanguageMode;
  title: string;
};

export class DrcPieCard extends Component<DrcPieCardProps> {
  private chart?: Highcharts.Chart;
  private containerRef = createRef<HTMLDivElement>();

  componentDidMount() {
    this.renderChart();
  }

  componentDidUpdate() {
    this.renderChart();
  }

  componentWillUnmount() {
    this.destroyChart();
  }

  private destroyChart() {
    const chart = this.chart;
    this.chart = undefined;

    if (!chart?.renderer) return;

    try {
      chart.destroy();
    } catch {
      // Highcharts can throw when React remounts a partly destroyed chart.
    }
  }

  private renderChart() {
    const container = this.containerRef.current;
    if (!container) return;

    this.destroyChart();
    container.replaceChildren();

    const summaries = DrcSummary.summarizeByEntity(this.props.data).sort(
      (first, second) => second.totalVolumeTon - first.totalVolumeTon,
    );
    if (summaries.length === 0) return;

    const t = getDictionary(this.props.language).drcBreakdown;
    const tonUnit = getDictionary(this.props.language).charts.tonUnit;
    this.chart = Highcharts.chart(container, {
      accessibility: { enabled: false },
      chart: {
        backgroundColor: "transparent",
        height: 320,
        style: { fontFamily: "var(--font-sans)" },
        type: "pie",
      },
      credits: { enabled: false },
      legend: { enabled: false },
      plotOptions: {
        pie: {
          borderColor: "var(--surface)",
          borderWidth: 2,
          dataLabels: {
            enabled: true,
            distance: 12,
            formatter: function () {
              const drc = (this.options.custom as { drc: number }).drc;
              return DrcBreakdown.format(drc);
            },
            style: {
              color: "var(--foreground)",
              fontSize: "11px",
              textOutline: "none",
            },
          },
        },
      },
      series: [{
        name: t.barSeriesName,
        type: "pie",
        data: summaries.map((item, index) => ({
          color: highchartsChartColors[index % highchartsChartColors.length],
          custom: { drc: item.averageDrc },
          name: formatMaterialLabelMarkup(item.name),
          y: item.totalVolumeTon,
        })),
      }],
      title: { text: "" },
      tooltip: {
        backgroundColor: "var(--overlay)",
        borderColor: "var(--accent)",
        borderRadius: 8,
        formatter: function () {
          const drc = (this.options.custom as { drc: number }).drc;
          const volume = this.y?.toLocaleString("th-TH", {
            maximumFractionDigits: 2,
          });
          return `${this.key}: <b>${DrcBreakdown.format(drc)}</b><br/>${volume} ${tonUnit}`;
        },
        style: { color: "var(--overlay-foreground)", fontSize: "13px" },
      },
    });
  }

  render() {
    const summaries = DrcSummary.summarizeByEntity(this.props.data).sort(
      (first, second) => second.totalVolumeTon - first.totalVolumeTon,
    );
    const t = getDictionary(this.props.language).drcBreakdown;

    return (
      <Panel>
        <PanelHeader description={this.props.description} title={this.props.title} />
        {summaries.length === 0 ? (
          <div className="grid min-h-[260px] place-items-center text-sm text-muted">
            {t.noData}
          </div>
        ) : (
          <>
            <div ref={this.containerRef} className="min-w-0" />
            <p className="mb-3 text-xs text-muted">{t.pieScaleHint}</p>
            <div className="grid gap-x-4 gap-y-2 sm:grid-cols-2">
              {summaries.map((item, index) => (
                <div key={item.name} className="flex min-w-0 items-start gap-2 text-sm">
                  <span
                    className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: highchartsChartColors[index % highchartsChartColors.length] }}
                  />
                  <span className="min-w-0 flex-1 break-words text-foreground"><MaterialLabel name={item.name} /></span>
                  <strong className="shrink-0 text-foreground">{DrcBreakdown.format(item.averageDrc)}</strong>
                </div>
              ))}
            </div>
          </>
        )}
      </Panel>
    );
  }
}
