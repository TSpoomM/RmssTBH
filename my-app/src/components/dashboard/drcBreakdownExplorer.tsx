"use client";

import { Component, createRef } from "react";
import Highcharts from "highcharts";
import { highchartsChartColors } from "@/src/components/charts/columnChart";
import { ThemedRankedBarChart } from "@/src/components/charts/rankedBarChart";
import { Panel, PanelHeader } from "@/src/components/layout/panel";
import type { MaterialDrcSummaryModel } from "@/src/core/models/dashboard/qualityRisk.model";

type EntityMaterialDrc = {
  materialDescription: string;
  averageDrc: number;
  totalVolumeTon: number;
};

type EntitySummary = {
  name: string;
  totalVolumeTon: number;
  averageDrc: number;
  materials: EntityMaterialDrc[];
};

type DrcBreakdownExplorerProps = {
  data: MaterialDrcSummaryModel[];
  title: string;
  description?: string;
  // e.g. "คลิกที่ผู้ขายในกราฟเพื่อดู %DRC แยกตามประเภทยาง"
  selectHint: string;
};

type DrcBreakdownExplorerState = {
  selectedName: string | null;
};

const formatDrc = (value: number) =>
  `${value.toLocaleString("th-TH", {
    maximumFractionDigits: 1,
    minimumFractionDigits: 1,
  })}%`;

// Long names crowd a pie's data labels, so the label itself is shortened;
// the tooltip and the side panel still show the full name.
const truncateName = (name: string, maxLength = 20) =>
  name.length > maxLength ? `${name.slice(0, maxLength - 1)}…` : name;

// Shows one pie slice per vendor/factory with its volume-weighted average
// %DRC, and a horizontal bar breaking the selected one down by material.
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

  componentDidUpdate() {
    this.renderChart();
  }

  componentWillUnmount() {
    this.mounted = false;
    this.destroyChart();
  }

  // Rows arrive grouped by entity (query orders by volume desc), so a Map
  // preserves that rank order while we fold in each entity's materials.
  private getSummaries(): EntitySummary[] {
    const order: string[] = [];
    const byName = new Map<string, EntitySummary>();

    this.props.data.forEach((row) => {
      let summary = byName.get(row.name);

      if (!summary) {
        summary = {
          name: row.name,
          totalVolumeTon: 0,
          averageDrc: 0,
          materials: [],
        };
        byName.set(row.name, summary);
        order.push(row.name);
      }

      summary.totalVolumeTon += row.totalVolumeTon;
      summary.materials.push({
        materialDescription: row.materialDescription,
        averageDrc: row.averageDrc,
        totalVolumeTon: row.totalVolumeTon,
      });
    });

    return order.map((name) => {
      const summary = byName.get(name);

      if (!summary) {
        throw new Error(`Missing summary for ${name}`);
      }

      const weightedSum = summary.materials.reduce(
        (sum, item) => sum + item.averageDrc * item.totalVolumeTon,
        0,
      );

      summary.averageDrc =
        summary.totalVolumeTon > 0 ? weightedSum / summary.totalVolumeTon : 0;

      return summary;
    });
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

  private getPieOptions(summaries: EntitySummary[]): Highcharts.Options {
    const selectedName = this.getSelected(summaries)?.name;

    return {
      accessibility: {
        enabled: false,
      },
      chart: {
        animation: {
          duration: 450,
        },
        backgroundColor: "transparent",
        height: 500,
        spacing: [16, 16, 16, 16],
        style: {
          fontFamily: "var(--font-sans)",
        },
        type: "pie",
      },
      colors: highchartsChartColors,
      credits: {
        enabled: false,
      },
      legend: {
        enabled: false,
      },
      plotOptions: {
        pie: {
          borderColor: "var(--surface)",
          borderRadius: 4,
          borderWidth: 2,
          cursor: "pointer",
          dataLabels: {
            connectorPadding: 4,
            distance: 14,
            enabled: true,
            formatter: function () {
              return `<b>${truncateName(this.name)}</b>: ${formatDrc(this.y ?? 0)}`;
            },
            style: {
              color: "var(--foreground)",
              fontSize: "11px",
              fontWeight: "700",
              textOutline: "none",
            },
            useHTML: true,
          },
          innerSize: "40%",
          size: "78%",
          point: {
            events: {
              click: (event) => {
                this.handleSelect(String(event.point.name));
              },
            },
          },
          states: {
            hover: {
              brightness: 0.06,
            },
          },
        },
        series: {
          animation: {
            duration: 450,
          },
        },
      },
      series: [
        {
          data: summaries.map((item, index) => ({
            color: highchartsChartColors[index % highchartsChartColors.length],
            name: item.name,
            selected: item.name === selectedName,
            sliced: item.name === selectedName,
            y: item.averageDrc,
          })),
          name: "%DRC เฉลี่ย",
          type: "pie",
        },
      ],
      title: {
        text: "",
      },
      tooltip: {
        backgroundColor: "var(--overlay)",
        borderColor: "var(--accent)",
        borderRadius: 8,
        borderWidth: 1,
        pointFormat:
          '<span style="color:{point.color}">●</span> {point.name}: <b>{point.y:.1f}%</b>',
        shadow: false,
        style: {
          color: "var(--overlay-foreground)",
          fontSize: "13px",
        },
      },
    };
  }

  private renderChart() {
    const container = this.containerRef.current;
    const summaries = this.getSummaries();

    if (!this.mounted || !container || summaries.length === 0) {
      return;
    }

    this.destroyChart();
    container.replaceChildren();

    this.chart = Highcharts.chart(container, this.getPieOptions(summaries));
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
    const summaries = this.getSummaries();
    const selected = this.getSelected(summaries);

    if (summaries.length === 0) {
      return (
        <Panel>
          <PanelHeader
            description={this.props.description}
            title={this.props.title}
          />
          <div className="grid min-h-[260px] place-items-center rounded-md border border-dashed border-separator bg-surface-secondary text-sm font-semibold text-muted">
            ไม่มีข้อมูล %DRC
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
            <div ref={this.containerRef} className="min-w-0" />
          </div>
          <div className="flex min-w-0 flex-col gap-3">
            <div className="flex items-baseline justify-between gap-2 border-b border-separator pb-2">
              <p className="min-w-0 truncate text-base font-bold text-foreground">
                {selected?.name}
              </p>
              <span className="shrink-0 text-lg font-extrabold text-accent">
                {selected ? formatDrc(selected.averageDrc) : "-"}
              </span>
            </div>
            <p className="text-sm text-muted">%DRC เฉลี่ยตามประเภทยาง</p>
            <ThemedRankedBarChart
              key={selected?.name}
              height={Math.max(220, materials.length * 46 + 100)}
              items={materials.map((item) => ({
                name: item.materialDescription,
                value: item.averageDrc,
              }))}
              labelWidth={200}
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
