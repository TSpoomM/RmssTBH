import Highcharts from "highcharts";
import { highchartsChartColors } from "@/src/components/charts/columnChart";
import type { EntitySummary } from "@/src/core/domain/drcSummary";

export { summarizeByEntity, type EntitySummary, type EntityMaterialDrc } from "@/src/core/domain/drcSummary";

export const formatDrc = (value: number) =>
  `${value.toLocaleString("th-TH", {
    maximumFractionDigits: 2,
    minimumFractionDigits: 2,
  })}%`;

// Shorten long names on the category axis; the tooltip shows the full name.
const truncateName = (name: string, maxLength = 20) =>
  name.length > maxLength ? `${name.slice(0, maxLength - 1)}…` : name;

export function buildDrcBarOptions(
  summaries: EntitySummary[],
  selectedName: string | undefined,
  onSelect: (name: string) => void,
  seriesName: string,
  volumeUnit: string,
): Highcharts.Options {
  return {
    accessibility: { enabled: false },
    chart: {
      animation: { duration: 450 },
      backgroundColor: "transparent",
      height: Math.max(300, summaries.length * 44 + 100),
      marginLeft: 150,
      marginRight: 65,
      style: { fontFamily: "var(--font-sans)" },
      type: "bar",
    },
    credits: { enabled: false },
    legend: { enabled: false },
    xAxis: {
      categories: summaries.map((item) => item.name),
      lineWidth: 0,
      tickWidth: 0,
      labels: {
        formatter: function () {
          return truncateName(String(this.value), 21);
        },
        style: { color: "var(--foreground)", fontSize: "11px" },
      },
    },
    yAxis: {
      min: 0,
      max: 100,
      tickInterval: 20,
      gridLineDashStyle: "Dash",
      gridLineColor: "var(--separator)",
      title: { text: "%DRC", style: { color: "var(--foreground)" } },
      labels: { format: "{value}%", style: { color: "var(--muted)" } },
    },
    plotOptions: {
      bar: {
        borderRadius: 4,
        borderWidth: 0,
        cursor: "pointer",
        dataLabels: {
          enabled: true,
          formatter: function () {
            return formatDrc(this.y ?? 0);
          },
          crop: false,
          overflow: "allow",
          style: {
            color: "var(--foreground)",
            fontSize: "11px",
            textOutline: "none",
          },
        },
        point: {
          events: {
            click: (event) => onSelect(String(event.point.name)),
          },
        },
      },
    },
    series: [
      {
        name: seriesName,
        type: "bar",
        data: summaries.map((item, index) => ({
          name: item.name,
          y: item.averageDrc,
          color: highchartsChartColors[index % highchartsChartColors.length],
          opacity: item.name === selectedName ? 1 : 0.6,
          custom: { volumeTon: item.totalVolumeTon },
        })),
      },
    ],
    title: { text: "" },
    tooltip: {
      backgroundColor: "var(--overlay)",
      borderColor: "var(--accent)",
      borderRadius: 8,
      borderWidth: 1,
      formatter: function () {
        const volumeTon = (
          this.options.custom as { volumeTon?: number } | undefined
        )?.volumeTon;
        const volume =
          volumeTon?.toLocaleString("th-TH", { maximumFractionDigits: 2 }) ??
          "-";
        return `${this.name}: <b>${formatDrc(this.y ?? 0)}</b><br/>${volume} ${volumeUnit}`;
      },
      shadow: false,
      style: { color: "var(--overlay-foreground)", fontSize: "13px" },
    },
  };
}
