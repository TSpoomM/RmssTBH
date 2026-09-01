"use client";

import { Component } from "react";
import clsx from "clsx";
import { ThemedColumnChart } from "@/src/components/charts/columnChart";
import { ThemedRankedBarChart } from "@/src/components/charts/rankedBarChart";
import type {
  MaterialDrcSummaryModel,
  MaterialQualityAreaType,
  MaterialQualityRiskModel,
} from "@/src/core/models/dashboard/qualityRisk.model";

type MaterialQualityRiskTableProps = {
  description?: string;
  drcFactoryData: MaterialDrcSummaryModel[];
  drcVendorData: MaterialDrcSummaryModel[];
  districtData: MaterialQualityRiskModel[];
  provinceData: MaterialQualityRiskModel[];
  title?: string;
  vendorData: MaterialQualityRiskModel[];
};

type MaterialQualityMode =
  | MaterialQualityAreaType
  | "drc-vendor"
  | "drc-factory";

type MaterialQualityRiskTableState = {
  mode: MaterialQualityMode;
};

type QualityMetricKey =
  | "drc"
  | "dirt"
  | "n2"
  | "p0"
  | "p30"
  | "pri"
  | "mv"
  | "ash";

type RiskLevel = "low" | "medium" | "high";

type QualityMetricConfig = {
  key: QualityMetricKey;
  label: string;
  maximumFractionDigits: number;
  minimumFractionDigits?: number;
};

const metrics: QualityMetricConfig[] = [
  {
    key: "drc",
    label: "DRC",
    maximumFractionDigits: 1,
    minimumFractionDigits: 1,
  },
  {
    key: "dirt",
    label: "Dirt",
    maximumFractionDigits: 3,
    minimumFractionDigits: 3,
  },
  {
    key: "n2",
    label: "N2",
    maximumFractionDigits: 2,
    minimumFractionDigits: 2,
  },
  {
    key: "p0",
    label: "P0",
    maximumFractionDigits: 1,
    minimumFractionDigits: 1,
  },
  {
    key: "p30",
    label: "P30",
    maximumFractionDigits: 1,
    minimumFractionDigits: 1,
  },
  {
    key: "pri",
    label: "PRI",
    maximumFractionDigits: 1,
    minimumFractionDigits: 1,
  },
  {
    key: "mv",
    label: "MV",
    maximumFractionDigits: 1,
    minimumFractionDigits: 1,
  },
  {
    key: "ash",
    label: "Ash",
    maximumFractionDigits: 2,
    minimumFractionDigits: 2,
  },
];

const riskLabel: Record<RiskLevel, string> = {
  low: "ปกติ",
  medium: "เฝ้าระวัง",
  high: "เสี่ยงสูง",
};

const riskBadgeClassName: Record<RiskLevel, string> = {
  low: "bg-success/10 text-success ring-success/20",
  medium: "bg-warning/12 text-warning ring-warning/25",
  high: "bg-danger/10 text-danger ring-danger/25",
};

const numberFormatter = new Intl.NumberFormat("th-TH", {
  maximumFractionDigits: 0,
});

export class MaterialQualityRiskTable extends Component<
  MaterialQualityRiskTableProps,
  MaterialQualityRiskTableState
> {
  state: MaterialQualityRiskTableState = {
    mode: "province",
  };

  private setMode = (mode: MaterialQualityMode) => {
    this.setState({ mode });
  };

  private getVisibleRows() {
    if (this.state.mode === "province") {
      return this.props.provinceData;
    }

    if (this.state.mode === "district") {
      return this.props.districtData;
    }

    return this.props.vendorData;
  }

  private formatMetricValue(
    item: MaterialQualityRiskModel,
    metric: QualityMetricConfig,
  ) {
    return new Intl.NumberFormat("th-TH", {
      maximumFractionDigits: metric.maximumFractionDigits,
      minimumFractionDigits: metric.minimumFractionDigits,
    }).format(item[metric.key]);
  }

  private getMetricRisk(key: QualityMetricKey, value: number): RiskLevel {
    if (key === "drc") {
      if (value < 55) return "high";
      if (value < 60) return "medium";
      return "low";
    }

    if (key === "pri") {
      if (value < 40) return "high";
      if (value < 50) return "medium";
      return "low";
    }

    const thresholds: Record<
      Exclude<QualityMetricKey, "drc" | "pri">,
      [number, number]
    > = {
      ash: [0.5, 0.7],
      dirt: [0.03, 0.05],
      mv: [25, 35],
      n2: [0.5, 0.7],
      p0: [10, 20],
      p30: [5, 10],
    };
    const [medium, high] = thresholds[key];

    if (value > high) return "high";
    if (value > medium) return "medium";
    return "low";
  }

  private getRowRisk(item: MaterialQualityRiskModel): RiskLevel {
    const risks = metrics.map((metric) =>
      this.getMetricRisk(metric.key, item[metric.key]),
    );

    if (risks.includes("high")) {
      return "high";
    }

    if (risks.includes("medium")) {
      return "medium";
    }

    return "low";
  }

  private getDrcHighlight(
    data: MaterialDrcSummaryModel[],
    direction: "max" | "min",
  ) {
    if (data.length === 0) {
      return undefined;
    }

    return data.reduce((selected, item) =>
      direction === "max"
        ? item.averageDrc > selected.averageDrc
          ? item
          : selected
        : item.averageDrc < selected.averageDrc
          ? item
          : selected,
    );
  }

  private formatDrcValue(value: number) {
    return new Intl.NumberFormat("th-TH", {
      maximumFractionDigits: 2,
      minimumFractionDigits: 2,
    }).format(value);
  }

  private renderModeButton(label: string, mode: MaterialQualityMode) {
    const isActive = this.state.mode === mode;

    return (
      <button
        className={clsx(
          "rounded-md px-3 py-1.5 text-xs font-bold transition-colors sm:text-sm",
          isActive
            ? "bg-accent text-accent-foreground shadow-sm"
            : "text-muted hover:text-foreground",
        )}
        type="button"
        onClick={() => this.setMode(mode)}
      >
        {label}
      </button>
    );
  }

  private renderDrcHighlightCard(
    title: string,
    item: MaterialDrcSummaryModel | undefined,
    tone: "accent" | "warning",
  ) {
    return (
      <div
        className={clsx(
          "flex min-h-36 flex-col justify-between rounded-md p-4 ring-1",
          tone === "accent"
            ? "bg-[#1f4b23] text-white ring-[#1f4b23]"
            : "bg-warning/10 text-[#8a5a1f] ring-warning/20",
        )}
      >
        <p className="text-sm font-bold opacity-80">{title}</p>
        <div className="flex flex-col gap-4">
          <h3 className="line-clamp-2 text-xl font-extrabold leading-snug">
            {item?.name ?? "-"}
          </h3>
          <p className="text-base font-bold opacity-85">
            {item ? this.formatDrcValue(item.averageDrc) : "0.00"}% ·{" "}
            {numberFormatter.format((item?.totalVolumeTon ?? 0) * 1000)} กก.
          </p>
        </div>
      </div>
    );
  }

  private renderDrcVendorMode() {
    const { drcVendorData } = this.props;
    const maxDrc = Math.max(...drcVendorData.map((item) => item.averageDrc), 0);

    return (
      <div className="w-full min-w-0">
        <ThemedRankedBarChart
          height={420}
          items={drcVendorData.map((item) => ({
            name: item.name,
            value: item.averageDrc,
          }))}
          labelWidth={260}
          maxValue={Math.min(100, Math.ceil(maxDrc / 5) * 5 + 5)}
          maxItems={15}
          title="%DRC แยกตามผู้ขาย (Top-15 ตามปริมาณ)"
          valueSuffix="%"
          xAxisTitle="%DRC"
        />
      </div>
    );
  }

  private renderDrcFactoryMode() {
    const { drcFactoryData } = this.props;
    const drcValues = drcFactoryData.map((item) => item.averageDrc);
    const minDrc = drcValues.length > 0 ? Math.min(...drcValues) : 0;
    const maxDrc = drcValues.length > 0 ? Math.max(...drcValues) : 100;

    return (
      <div className="w-full min-w-0">
        <ThemedColumnChart
          categories={drcFactoryData.map((item) => item.name)}
          height={360}
          legendEnabled={false}
          maxValue={Math.min(100, Math.ceil(maxDrc / 5) * 5 + 5)}
          minValue={Math.max(0, Math.floor(minDrc / 5) * 5 - 5)}
          series={[
            {
              name: "%DRC",
              data: drcFactoryData.map((item) => item.averageDrc),
            },
          ]}
          title="%DRC เฉลี่ยถ่วงน้ำหนักรายสาขา"
          valueSuffix="%"
          xAxisTitle="สาขา"
          yAxisTitle="%DRC"
        />
      </div>
    );
  }

  private renderTableMode() {
    const rows = this.getVisibleRows();
    const mode = this.state.mode;
    const getRowKey = (item: MaterialQualityRiskModel, index: number) => {
      if (item.areaType === "vendor") {
        return `${item.areaType}-${item.vendorName ?? "unknown"}-${index}`;
      }

      return `${item.areaType}-${item.provinceName}-${item.districtName ?? "all"}`;
    };

    return (
      <>
        <div className="min-w-0 overflow-x-auto">
          <table className="w-full min-w-[1080px] border-collapse text-left text-xs sm:text-sm">
            <thead>
              <tr className="bg-[#1f4b23] text-white">
                {mode === "province" ? (
                  <th className="border border-separator px-3 py-2 font-bold">
                    จังหวัด
                  </th>
                ) : null}
                {mode === "district" ? (
                  <>
                    <th className="border border-separator px-3 py-2 font-bold">
                      อำเภอ
                    </th>
                    <th className="border border-separator px-3 py-2 font-bold">
                      จังหวัด
                    </th>
                  </>
                ) : null}
                {mode === "vendor" ? (
                  <th className="border border-separator px-3 py-2 font-bold">
                    ผู้ขาย
                  </th>
                ) : null}
                <th className="border border-separator px-3 py-2 text-right font-bold">
                  เอกสาร
                </th>
                {metrics.map((metric) => (
                  <th
                    key={metric.key}
                    className="border border-separator px-3 py-2 text-center font-bold"
                  >
                    {metric.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((item, index) => (
                <tr
                  key={getRowKey(item, index)}
                  className={
                    index % 2 === 0 ? "bg-surface-secondary/60" : "bg-surface"
                  }
                >
                  {mode === "province" ? (
                    <td className="border border-separator px-3 py-2 font-bold text-[#1f4b23]">
                      {item.provinceName}
                    </td>
                  ) : null}
                  {mode === "district" ? (
                    <>
                      <td className="border border-separator px-3 py-2 font-bold text-[#1f4b23]">
                        {item.districtName ?? "-"}
                      </td>
                      <td className="border border-separator px-3 py-2 text-muted">
                        {item.provinceName}
                      </td>
                    </>
                  ) : null}
                  {mode === "vendor" ? (
                    <td className="border border-separator px-3 py-2 font-bold text-[#1f4b23]">
                      <span className="block max-w-[28rem] truncate">
                        {item.vendorName ?? "-"}
                      </span>
                    </td>
                  ) : null}
                  <td className="border border-separator px-3 py-2 text-right tabular-nums">
                    {numberFormatter.format(item.documentCount)}
                  </td>
                  {metrics.map((metric) => {
                    const metricRisk = this.getMetricRisk(
                      metric.key,
                      item[metric.key],
                    );

                    return (
                      <td
                        key={metric.key}
                        className="border border-separator px-2 py-2 text-center"
                      >
                        <span
                          className={clsx(
                            "inline-flex min-w-14 justify-center rounded-md px-2 py-0.5 text-xs font-bold tabular-nums ring-1 sm:text-sm",
                            riskBadgeClassName[metricRisk],
                          )}
                        >
                          {this.formatMetricValue(item, metric)}
                        </span>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <p className="text-xs italic leading-6 text-muted sm:text-sm">
          {mode === "vendor"
            ? "แสดงผู้ขาย Top 15 ตามปริมาณรับซื้อสูงสุด"
            : "แสดง 10 พื้นที่ที่มีปริมาณรับซื้อสูงสุดในแต่ละมุมมอง"}
          สีในตารางเป็นเกณฑ์เฝ้าระวังเบื้องต้นของค่าเฉลี่ยแต่ละตัวชี้วัด
        </p>
      </>
    );
  }

  render() {
    return (
      <div className="flex w-full min-w-0 flex-col gap-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <h2 className="text-xl font-bold leading-tight text-foreground">
              {this.props.title ?? "คุณภาพวัตถุดิบ"}
            </h2>
            <p className="text-sm text-muted">
              {this.props.description ??
                "ตารางความเสี่ยงคุณภาพเฉลี่ย แยกตามจังหวัดและอำเภอ"}
            </p>
          </div>

          <div className="inline-flex w-fit flex-wrap rounded-lg border border-accent/35 bg-surface-secondary p-1">
            {this.renderModeButton("จังหวัด", "province")}
            {this.renderModeButton("อำเภอ", "district")}
            {this.renderModeButton("ผู้ขาย", "vendor")}
            {this.renderModeButton("%DRC ผู้ขาย", "drc-vendor")}
            {this.renderModeButton("%DRC สาขา", "drc-factory")}
          </div>
        </div>

        {this.state.mode === "drc-vendor" ? this.renderDrcVendorMode() : null}
        {this.state.mode === "drc-factory" ? this.renderDrcFactoryMode() : null}
        {this.state.mode === "province" ||
        this.state.mode === "district" ||
        this.state.mode === "vendor"
          ? this.renderTableMode()
          : null}
      </div>
    );
  }
}
