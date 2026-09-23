"use client";

import { Component } from "react";
import clsx from "clsx";
import {
  getQualityRisk,
  type QualityMetricKey,
  type QualityRiskLevel,
} from "@/src/lib/qualityThresholds";
import { Panel, PanelHeader } from "@/src/components/layout/panel";
import type {
  MaterialQualityAreaType,
  MaterialQualityRiskModel,
} from "@/src/core/models/dashboard/qualityRisk.model";

type MaterialQualityRiskTableProps = {
  description?: string;
  districtData: MaterialQualityRiskModel[];
  provinceData: MaterialQualityRiskModel[];
  title?: string;
  vendorData: MaterialQualityRiskModel[];
};

type MaterialQualityMode = MaterialQualityAreaType;

type MaterialQualityRiskTableState = {
  mode: MaterialQualityMode;
};

type RiskLevel = QualityRiskLevel;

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
    return getQualityRisk(key, value);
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
      <Panel>
        <PanelHeader
          actions={
            <div className="inline-flex w-fit flex-wrap rounded-lg border border-separator bg-surface-secondary p-1">
              {this.renderModeButton("จังหวัด", "province")}
              {this.renderModeButton("อำเภอ", "district")}
              {this.renderModeButton("ผู้ขาย", "vendor")}
            </div>
          }
          description={
            this.props.description ??
            "ตารางความเสี่ยงคุณภาพเฉลี่ย แยกตามจังหวัดและอำเภอ"
          }
          title={this.props.title ?? "คุณภาพวัตถุดิบ"}
        />

        {this.renderTableMode()}
      </Panel>
    );
  }
}
