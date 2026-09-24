import type Highcharts from "highcharts";
import { highchartsChartColors } from "@/src/components/charts/columnChart";
import type { MaterialDrcSummaryModel } from "@/src/core/models/dashboard/qualityRisk.model";

export type EntityMaterialDrc = {
  materialDescription: string;
  averageDrc: number;
  totalVolumeTon: number;
};

export type EntitySummary = {
  name: string;
  totalVolumeTon: number;
  averageDrc: number;
  materials: EntityMaterialDrc[];
};

export const formatDrc = (value: number) =>
  `${value.toLocaleString("th-TH", {
    maximumFractionDigits: 1,
    minimumFractionDigits: 1,
  })}%`;

// Long names crowd a pie's data labels, so the label itself is shortened;
// the tooltip and the side panel still show the full name.
const truncateName = (name: string, maxLength = 20) =>
  name.length > maxLength ? `${name.slice(0, maxLength - 1)}…` : name;

// Rows arrive grouped by entity (query orders by volume desc), so a Map
// preserves that rank order while we fold in each entity's materials.
export function summarizeByEntity(
  data: MaterialDrcSummaryModel[],
): EntitySummary[] {
  const order: string[] = [];
  const byName = new Map<string, EntitySummary>();

  data.forEach((row) => {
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

export function buildDrcPieOptions(
  summaries: EntitySummary[],
  selectedName: string | undefined,
  onSelect: (name: string) => void,
): Highcharts.Options {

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
              onSelect(String(event.point.name));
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
