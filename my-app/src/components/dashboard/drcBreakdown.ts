import Highcharts from "highcharts";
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

const fadedSliceOpacity = 0.3;

// Long names crowd a pie's data labels, so the label itself is shortened;
// the tooltip and the side panel still show the full name.
const truncateName = (name: string, maxLength = 20) =>
  name.length > maxLength ? `${name.slice(0, maxLength - 1)}…` : name;

// Folds each entity's material rows together and ranks entities by their
// volume-weighted average %DRC, highest first.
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

  const summaries = order.map((name) => {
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

  return summaries.sort(
    (first, second) => second.averageDrc - first.averageDrc,
  );
}

export function buildDrcPieOptions(
  summaries: EntitySummary[],
  selectedName: string | undefined,
  onSelect: (name: string) => void,
  seriesName: string,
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
        dataLabels: [
          // Name outside the slice.
          {
            connectorPadding: 4,
            distance: 14,
            enabled: true,
            formatter: function () {
              return `<b>${truncateName(this.name)}</b>`;
            },
            style: {
              color: "var(--foreground)",
              fontSize: "11px",
              fontWeight: "700",
              textOutline: "none",
            },
            useHTML: true,
          },
          // %DRC inside its slice so it can never be clipped.
          {
            distance: "-28%",
            enabled: true,
            formatter: function () {
              return formatDrc(this.y ?? 0);
            },
            style: {
              color: "var(--foreground)",
              fontSize: "13px",
              fontWeight: "800",
              textOutline: "2px var(--surface)",
            },
          },
        ],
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
          // Fading is done per slice; skip Highcharts' own dimming on hover.
          inactive: {
            opacity: 1,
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
        data: summaries.map((item, index) => {
          const color =
            highchartsChartColors[index % highchartsChartColors.length];
          const isSelected = item.name === selectedName;

          // Only the selected slice keeps its full colour; the rest are
          // faded so the one being broken down stands out. `color` stays a
          // CSS custom property reference (so it stays correct in both
          // themes), so fading is done with `opacity` instead of resolving
          // and re-blending the colour in JS.
          return {
            color,
            name: item.name,
            opacity: isSelected ? 1 : fadedSliceOpacity,
            sliced: isSelected,
            y: item.averageDrc,
          };
        }),
        name: seriesName,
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
