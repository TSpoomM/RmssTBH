"use client";

import { Component, createRef } from "react";
import Highcharts from "highcharts";
import { highchartsChartColors } from "@/src/components/charts/columnChart";
import type { MaterialDrcSummaryModel } from "@/src/core/models/dashboard/qualityRisk.model";

type MaterialDrcColumnChartProps = {
  data: MaterialDrcSummaryModel[];
  sortCategoriesByTotalVolume?: boolean;
  subtitle: string;
  title: string;
  xAxisTitle: string;
};

type DrcChartData = {
  categories: string[];
  maxDrc: number;
  minDrc: number;
  series: {
    name: string;
    data: number[];
  }[];
};

export class MaterialDrcColumnChart extends Component<MaterialDrcColumnChartProps> {
  private chart?: Highcharts.Chart;
  private containerRef = createRef<HTMLDivElement>();
  private mounted = false;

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

  private getChartData(): DrcChartData {
    const categoryTotals = new Map<string, number>();
    const categoryNames = new Set<string>();
    const materialNames = new Set<string>();

    this.props.data.forEach((item) => {
      categoryNames.add(item.name);
      categoryTotals.set(
        item.name,
        (categoryTotals.get(item.name) ?? 0) + item.totalVolumeTon,
      );
      materialNames.add(item.materialDescription);
    });

    const categories = this.props.sortCategoriesByTotalVolume
      ? Array.from(categoryTotals.entries())
        .sort(([, totalA], [, totalB]) => totalB - totalA)
        .map(([name]) => name)
      : Array.from(categoryNames);
    const materials = Array.from(materialNames).sort((a, b) =>
      a.localeCompare(b, "th"),
    );
    const valueByCategoryAndMaterial = new Map<string, number>();

    this.props.data.forEach((item) => {
      valueByCategoryAndMaterial.set(
        `${item.name}::${item.materialDescription}`,
        item.averageDrc,
      );
    });

    const series = materials.map((materialDescription) => ({
      name: materialDescription,
      data: categories.map(
        (category) =>
          valueByCategoryAndMaterial.get(
            `${category}::${materialDescription}`,
          ) ?? 0,
      ),
    }));
    const drcValues = this.props.data.map((item) => item.averageDrc);

    return {
      categories,
      maxDrc: drcValues.length > 0 ? Math.max(...drcValues) : 100,
      minDrc: drcValues.length > 0 ? Math.min(...drcValues) : 0,
      series,
    };
  }

  private getMaxYAxis(maxDrc: number) {
    return Math.min(100, Math.ceil(maxDrc / 5) * 5 + 5);
  }

  private getChartOptions(chartData: DrcChartData): Highcharts.Options {
    const chartHeight = Math.max(1000, chartData.categories.length * 42 + 150);

    return {
      accessibility: {
        enabled: false,
      },
      chart: {
        animation: {
          duration: 650,
        },
        backgroundColor: "transparent",
        height: chartHeight,
        marginLeft: this.props.sortCategoriesByTotalVolume ? 270 : 180,
        spacing: [20, 42, 28, 20],
        style: {
          fontFamily: "var(--font-sans)",
        },
        type: "bar",
      },
      colors: highchartsChartColors,
      credits: {
        enabled: false,
      },
      legend: {
        align: "center",
        enabled: chartData.series.length > 1,
        itemHoverStyle: {
          color: "var(--accent)",
        },
        itemStyle: {
          color: "var(--foreground)",
          fontSize: "13px",
          fontWeight: "700",
        },
        margin: 18,
        symbolRadius: 3,
      },
      plotOptions: {
        bar: {
          borderColor: "transparent",
          borderRadius: 5,
          dataLabels: {
            align: "left",
            crop: false,
            enabled: true,
            formatter: function () {
              if (!this.y) {
                return "";
              }

              return `${this.y.toLocaleString("th-TH", {
                maximumFractionDigits: 2,
                minimumFractionDigits: 2,
              })}%`;
            },
            inside: false,
            overflow: "allow",
            padding: 6,
            style: {
              color: "var(--foreground)",
              fontSize: "12px",
              fontWeight: "700",
              textOutline: "none",
            },
            x: 6,
          },
          groupPadding: 0.08,
          maxPointWidth: 30,
          pointPadding: 0.04,
        },
        series: {
          animation: {
            duration: 650,
          },
          states: {
            inactive: {
              opacity: 0.72,
            },
          },
        },
      },
      series: chartData.series.map((item, index) => ({
        color: highchartsChartColors[index % highchartsChartColors.length],
        data: item.data,
        name: item.name,
        type: "bar",
      })),
      title: {
        text: "",
      },
      tooltip: {
        backgroundColor: "var(--overlay)",
        borderColor: "var(--accent)",
        borderRadius: 8,
        borderWidth: 1,
        shared: true,
        shadow: false,
        style: {
          color: "var(--overlay-foreground)",
          fontSize: "13px",
        },
        valueDecimals: 2,
        valueSuffix: "%",
      },
      xAxis: {
        categories: chartData.categories,
        labels: {
          reserveSpace: true,
          style: {
            color: "var(--foreground)",
            fontSize: "13px",
            fontWeight: "700",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap",
          },
        },
        lineColor: "var(--separator)",
        tickLength: 0,
        title: {
          text: undefined,
        },
      },
      yAxis: {
        allowDecimals: false,
        endOnTick: true,
        gridLineColor: "var(--separator)",
        gridLineDashStyle: "Dash",
        labels: {
          style: {
            color: "var(--muted)",
            fontSize: "13px",
          },
        },
        max: this.getMaxYAxis(chartData.maxDrc),
        maxPadding: 0.16,
        min: 0,
        title: {
          style: {
            color: "var(--muted)",
            fontWeight: "700",
          },
          text: "%DRC",
        },
      },
    };
  }

  private renderChart() {
    const container = this.containerRef.current;
    const chartData = this.getChartData();

    if (!this.mounted || !container || chartData.categories.length === 0) {
      return;
    }

    this.destroyChart();
    container.replaceChildren();

    this.chart = Highcharts.chart(container, this.getChartOptions(chartData));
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
    const chartData = this.getChartData();

    return (
      <div className="flex w-full min-w-0 flex-col gap-4">
        <div>
          <h2 className="text-xl font-bold leading-tight text-foreground">
            {this.props.title}
          </h2>
          <p className="text-sm text-muted">{this.props.subtitle}</p>
        </div>

        {chartData.categories.length > 0 && chartData.series.length > 0 ? (
          <div className="min-w-0" ref={this.containerRef} />
        ) : (
          <div className="grid min-h-[260px] place-items-center rounded-md border border-dashed border-separator bg-surface-secondary text-sm font-semibold text-muted">
            No %DRC data
          </div>
        )}
      </div>
    );
  }
}
