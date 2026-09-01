"use client";

import { Component } from "react";
import clsx from "clsx";
import type {
  MaterialQualityOverviewModel,
  MaterialTestingFactoryOverviewModel,
  MaterialTestingVendorOverviewModel,
} from "@/src/core/models/dashboard/material-quality-risk.model";

type MaterialTestingOverviewProps = {
  description?: string;
  factoryData: MaterialTestingFactoryOverviewModel[];
  overviewData: MaterialQualityOverviewModel[];
  title?: string;
  vendorData: MaterialTestingVendorOverviewModel[];
};

type MaterialTestingMode = "overview" | "factory" | "vendor";

type MaterialTestingOverviewState = {
  mode: MaterialTestingMode;
};

type RiskLevel = "low" | "medium" | "high";

const riskBadgeClassName: Record<RiskLevel, string> = {
  low: "bg-success/10 text-success ring-success/20",
  medium: "bg-warning/12 text-warning ring-warning/25",
  high: "bg-danger/10 text-danger ring-danger/25",
};

const numberFormatter = new Intl.NumberFormat("th-TH", {
  maximumFractionDigits: 0,
});

export class MaterialTestingOverview extends Component<
  MaterialTestingOverviewProps,
  MaterialTestingOverviewState
> {
  state: MaterialTestingOverviewState = {
    mode: "overview",
  };

  private setMode = (mode: MaterialTestingMode) => {
    this.setState({ mode });
  };

  private formatCoverageValue(value: number) {
    return new Intl.NumberFormat("th-TH", {
      maximumFractionDigits: 1,
      minimumFractionDigits: 1,
    }).format(value);
  }

  private formatAverageValue(item: MaterialQualityOverviewModel) {
    return this.formatTestAverageValue(item.testName, item.averageValue);
  }

  private formatTestAverageValue(testName: string, value: number) {
    const fractionDigits = testName === "Dirt" || testName === "Ash" ? 3 : 1;

    return new Intl.NumberFormat("th-TH", {
      maximumFractionDigits: fractionDigits,
      minimumFractionDigits: fractionDigits,
    }).format(value);
  }

  private getCoverageRisk(value: number): RiskLevel {
    if (value >= 95) {
      return "low";
    }

    if (value >= 80) {
      return "medium";
    }

    return "high";
  }

  private renderModeButton(label: string, mode: MaterialTestingMode) {
    const isActive = this.state.mode === mode;

    return (
      <button
        className={clsx(
          "rounded-md px-4 py-2 text-sm font-bold transition-colors",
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

  private renderOverviewMode() {
    return (
      <div className="min-w-0 overflow-x-auto">
        <table className="w-full min-w-[760px] border-collapse text-left text-sm">
          <thead>
            <tr className="bg-[#1f4b23] text-white">
              <th className="border border-separator px-4 py-3 font-bold">
                รายการทดสอบ
              </th>
              <th className="border border-separator px-4 py-3 text-center font-bold">
                ความครอบคลุม
              </th>
              <th className="border border-separator px-4 py-3 text-right font-bold">
                จำนวนที่ตรวจ
              </th>
              <th className="border border-separator px-4 py-3 text-right font-bold">
                ค่าเฉลี่ย
              </th>
            </tr>
          </thead>
          <tbody>
            {this.props.overviewData.map((item, index) => {
              const coverageRisk = this.getCoverageRisk(item.coveragePercent);

              return (
                <tr
                  key={item.testName}
                  className={
                    index % 2 === 0 ? "bg-surface-secondary/60" : "bg-surface"
                  }
                >
                  <td className="border border-separator px-4 py-3 text-lg font-bold text-[#1f4b23]">
                    {item.testName}
                  </td>
                  <td className="border border-separator px-4 py-3 text-center">
                    <span
                      className={clsx(
                        "inline-flex min-w-20 justify-center rounded-md px-3 py-1 text-sm font-bold tabular-nums ring-1",
                        riskBadgeClassName[coverageRisk],
                      )}
                    >
                      {this.formatCoverageValue(item.coveragePercent)}%
                    </span>
                  </td>
                  <td className="border border-separator px-4 py-3 text-right text-base font-bold tabular-nums">
                    {numberFormatter.format(item.inspectedCount)}
                  </td>
                  <td className="border border-separator px-4 py-3 text-right text-base font-bold tabular-nums">
                    {this.formatAverageValue(item)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    );
  }

  private renderFactoryMode() {
    const testRows =
      this.props.overviewData.length > 0
        ? this.props.overviewData.map((item) => item.testName)
        : (this.props.factoryData[0]?.tests.map((item) => item.testName) ?? []);

    return (
      <div className="min-w-0 overflow-x-auto">
        <table className="w-full min-w-[1080px] border-collapse text-left text-sm">
          <thead>
            <tr className="bg-[#1f4b23] text-white">
              <th className="sticky left-0 z-10 border border-separator bg-[#1f4b23] px-4 py-3 font-bold">
                รายการทดสอบ
              </th>
              {this.props.factoryData.map((factory) => (
                <th
                  key={factory.factoryCode}
                  className="min-w-36 border border-separator px-4 py-3 text-center font-bold"
                >
                  <span className="block leading-snug">
                    {factory.factoryLabel}
                  </span>
                  <span className="mt-1 block text-xs font-semibold opacity-75">
                    ตรวจ {numberFormatter.format(factory.testedDocumentCount)}{" "}
                    เอกสาร
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {testRows.map((testName, index) => (
              <tr
                key={testName}
                className={
                  index % 2 === 0 ? "bg-surface-secondary/60" : "bg-surface"
                }
              >
                <td
                  className={clsx(
                    "sticky left-0 z-10 border border-separator px-4 py-3 text-lg font-bold text-[#1f4b23]",
                    index % 2 === 0 ? "bg-surface-secondary" : "bg-surface",
                  )}
                >
                  {testName}
                </td>
                {this.props.factoryData.map((factory) => {
                  const item = factory.tests.find(
                    (test) => test.testName === testName,
                  );
                  const inspectedCount = item?.inspectedCount ?? 0;

                  return (
                    <td
                      key={`${factory.factoryCode}-${testName}`}
                      className="border border-separator px-4 py-3 text-center"
                      title={`${item?.testName ?? testName}: ${numberFormatter.format(
                        inspectedCount,
                      )}/${numberFormatter.format(factory.totalCount)} รายการ`}
                    >
                      {inspectedCount > 0 ? (
                        <span className="inline-flex min-w-20 justify-center rounded-md bg-surface-secondary px-3 py-1 text-sm font-bold text-foreground tabular-nums ring-1 ring-separator">
                          {this.formatTestAverageValue(
                            testName,
                            item?.averageValue ?? 0,
                          )}
                        </span>
                      ) : (
                        <span className="text-sm font-semibold text-muted">
                          -
                        </span>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  private renderVendorMode() {
    const testRows =
      this.props.overviewData.length > 0
        ? this.props.overviewData.map((item) => item.testName)
        : (this.props.vendorData[0]?.tests.map((item) => item.testName) ?? []);

    return (
      <div className="min-w-0 overflow-x-auto">
        <table className="w-full min-w-[1120px] border-collapse text-left text-sm">
          <thead>
            <tr className="bg-[#1f4b23] text-white">
              <th className="sticky left-0 z-10 border border-separator bg-[#1f4b23] px-4 py-3 font-bold">
                ผู้ขาย
              </th>
              <th className="border border-separator px-4 py-3 text-right font-bold">
                ตรวจ
              </th>
              {testRows.map((testName) => (
                <th
                  key={testName}
                  className="min-w-28 border border-separator px-4 py-3 text-center font-bold"
                >
                  {testName}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {this.props.vendorData.map((vendor, index) => (
              <tr
                key={vendor.vendorKey}
                className={
                  index % 2 === 0 ? "bg-surface-secondary/60" : "bg-surface"
                }
              >
                <td
                  className={clsx(
                    "sticky left-0 z-10 border border-separator px-4 py-3 font-bold text-[#1f4b23]",
                    index % 2 === 0 ? "bg-surface-secondary" : "bg-surface",
                  )}
                >
                  <span className="block max-w-[22rem] truncate">
                    {vendor.vendorName}
                  </span>
                  <span className="mt-1 block text-xs font-semibold text-muted">
                    {numberFormatter.format(vendor.totalCount)} รายการ
                  </span>
                </td>
                <td className="border border-separator px-4 py-3 text-right font-bold tabular-nums">
                  {numberFormatter.format(vendor.testedDocumentCount)}
                </td>
                {testRows.map((testName) => {
                  const item = vendor.tests.find(
                    (test) => test.testName === testName,
                  );
                  const inspectedCount = item?.inspectedCount ?? 0;
                  const coveragePercent = item?.coveragePercent ?? 0;
                  const coverageRisk = this.getCoverageRisk(coveragePercent);

                  return (
                    <td
                      key={`${vendor.vendorKey}-${testName}`}
                      className="border border-separator px-4 py-3 text-center"
                      title={`${item?.testName ?? testName}: ตรวจ ${numberFormatter.format(
                        inspectedCount,
                      )}/${numberFormatter.format(vendor.totalCount)} เอกสาร`}
                    >
                      {inspectedCount > 0 ? (
                        <span
                          className={clsx(
                            "inline-flex min-w-20 justify-center rounded-md px-3 py-1 text-sm font-bold tabular-nums ring-1",
                            riskBadgeClassName[coverageRisk],
                          )}
                        >
                          {this.formatCoverageValue(coveragePercent)}%
                        </span>
                      ) : (
                        <span className="text-sm font-semibold text-muted">
                          -
                        </span>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  render() {
    return (
      <div className="flex w-full min-w-0 flex-col gap-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <h2 className="text-3xl font-bold leading-tight text-foreground">
              {this.props.title ?? "การทดสอบ"}
            </h2>
            <p className="text-base text-muted">
              {this.props.description ??
                "ภาพรวมความครอบคลุมและค่าเฉลี่ยของรายการทดสอบวัตถุดิบ"}
            </p>
          </div>

          <div className="inline-flex w-fit flex-wrap rounded-lg border border-accent/35 bg-surface-secondary p-1">
            {this.renderModeButton("ภาพรวมทุกรายการ", "overview")}
            {this.renderModeButton("แยกตามโรงงาน", "factory")}
            {this.renderModeButton("ผู้ขาย", "vendor")}
          </div>
        </div>

        {this.state.mode === "overview" ? this.renderOverviewMode() : null}
        {this.state.mode === "factory" ? this.renderFactoryMode() : null}
        {this.state.mode === "vendor" ? this.renderVendorMode() : null}
      </div>
    );
  }
}
