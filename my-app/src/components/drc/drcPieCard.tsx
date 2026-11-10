"use client";

import type { MaterialDrcSummaryModel } from "@/src/core/models/dashboard/qualityRisk.model";
import type { LanguageMode } from "@/src/lib/navigation";

import { Component, createRef } from "react";
import Highcharts from "highcharts";
import clsx from "clsx";

import { highchartsChartColors } from "@/src/components/charts/columnChart";
import { DrcBreakdown } from "@/src/components/drc/drcBreakdown";
import { DrcSummary } from "@/src/core/domain/drcSummary";
import { Panel, PanelHeader } from "@/src/components/layout/panel";
import { getDictionary } from "@/src/i18n/dictionary";
import { formatMaterialLabelMarkup } from "@/src/lib/materialLabel";
import { MaterialLabel } from "@/src/components/ui/materialLabel";
import { integerFormatter, percentFormatter } from "@/src/lib/formatters";

type DrcPieCardProps = {
  data: MaterialDrcSummaryModel[];
  description?: string;
  language: LanguageMode;
  title: string;
  /** Makes the slices and list rows clickable; fires with the entity name. */
  onSelect?: (name: string) => void;
  /** Pulls this entity's slice out and highlights its row. */
  selectedName?: string;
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
          cursor: this.props.onSelect ? "pointer" : undefined,
          point: {
            events: {
              click: (event) => {
                const name = (event.point.options.custom as { name: string })
                  .name;

                this.props.onSelect?.(name);
              },
            },
          },
          dataLabels: {
            enabled: true,
            distance: 12,
            formatter: function () {
              return `${percentFormatter.format(this.percentage ?? 0)}%`;
            },
            style: {
              color: "var(--foreground)",
              fontSize: "11px",
              textOutline: "none",
            },
          },
        },
      },
      series: [
        {
          name: tonUnit,
          type: "pie",
          data: summaries.map((item, index) => ({
            color: highchartsChartColors[index % highchartsChartColors.length],
            custom: { drc: item.averageDrc, name: item.name },
            name: formatMaterialLabelMarkup(item.name),
            sliced: item.name === this.props.selectedName,
            y: item.totalVolumeTon,
          })),
        },
      ],
      title: { text: "" },
      tooltip: {
        backgroundColor: "var(--overlay)",
        borderColor: "var(--accent)",
        borderRadius: 8,
        formatter: function () {
          const drc = (this.options.custom as { drc: number }).drc;
          const volume = integerFormatter.format(this.y ?? 0);
          const share = percentFormatter.format(this.percentage ?? 0);

          return `${this.key}: <b>${DrcBreakdown.format(drc)}</b><br/>${volume} ${tonUnit} (${share}%)`;
        },
        style: { color: "var(--overlay-foreground)", fontSize: "13px" },
      },
    });
  }

  render() {
    const summaries = DrcSummary.summarizeByEntity(this.props.data);
    const dictionary = getDictionary(this.props.language);
    const t = dictionary.drcBreakdown;
    const maxDrc = Math.max(...summaries.map((item) => item.averageDrc), 1);

    return (
      <Panel>
        <PanelHeader
          description={this.props.description}
          title={this.props.title}
        />
        {summaries.length === 0 ? (
          <div className="grid min-h-[260px] place-items-center text-sm text-muted">
            {t.noData}
          </div>
        ) : (
          <>
            <div ref={this.containerRef} className="min-w-0" />
            <p className="mb-3 text-xs text-muted">{t.pieScaleHint}</p>
            <div className="rounded-xl border border-separator/70 bg-surface-secondary/50 p-3.5">
              <ol className="flex flex-col gap-2">
                {summaries.map((item, index) => {
                  const content = (
                    <>
                      <div className="flex items-baseline justify-between gap-2 text-xs">
                        <span
                          className="min-w-0 truncate font-semibold text-foreground"
                          title={item.name}
                        >
                          <span className="mr-1.5 text-muted">
                            {index + 1}.
                          </span>
                          <MaterialLabel name={item.name} />
                        </span>
                        <span className="flex shrink-0 items-baseline gap-2 font-bold tabular-nums text-foreground">
                          <span>
                            {integerFormatter.format(item.totalVolumeTon)}{" "}
                            {dictionary.charts.tonUnit}
                          </span>
                          <span className="text-muted">·</span>
                          <span>{DrcBreakdown.format(item.averageDrc)}</span>
                        </span>
                      </div>
                      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-surface-tertiary">
                        <div
                          className="h-full rounded-full bg-accent"
                          style={{
                            width: `${Math.max(0, item.averageDrc / maxDrc) * 100}%`,
                          }}
                        />
                      </div>
                    </>
                  );

                  return (
                    <li key={item.name} className="min-w-0">
                      {this.props.onSelect ? (
                        <button
                          aria-pressed={item.name === this.props.selectedName}
                          className={clsx(
                            "block w-full rounded-md px-1.5 py-1 text-left transition-colors hover:bg-accent-soft",
                            item.name === this.props.selectedName &&
                              "bg-accent-soft ring-1 ring-accent",
                          )}
                          type="button"
                          onClick={() => this.props.onSelect?.(item.name)}
                        >
                          {content}
                        </button>
                      ) : (
                        content
                      )}
                    </li>
                  );
                })}
              </ol>
            </div>
          </>
        )}
      </Panel>
    );
  }
}
