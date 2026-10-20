"use client";

import { Component } from "react";
import clsx from "clsx";
import type {
  MaterialQualityOverviewModel,
  MaterialTestingFactoryOverviewModel,
  MaterialTestingVendorOverviewModel,
} from "@/src/core/models/dashboard/qualityRisk.model";
import { getDictionary } from "@/src/i18n/dictionary";
import type { LanguageMode } from "@/src/lib/navigation";

type RiskLevel = "low" | "medium" | "high";

const riskBadgeClassName: Record<RiskLevel, string> = {
  low: "bg-success/10 text-success ring-success/20",
  medium: "bg-warning/12 text-warning ring-warning/25",
  high: "bg-danger/10 text-danger ring-danger/25",
};

const numberFormatter = new Intl.NumberFormat("th-TH", {
  maximumFractionDigits: 0,
});

const coverageFormatter = new Intl.NumberFormat("th-TH", {
  maximumFractionDigits: 2,
  minimumFractionDigits: 2,
});

const formatCoverageValue = (value: number) => coverageFormatter.format(value);

const formatTestAverageValue = (_testName: string, value: number) => {
  return new Intl.NumberFormat("th-TH", {
    maximumFractionDigits: 2,
    minimumFractionDigits: 2,
  }).format(value);
};

const getCoverageRisk = (value: number): RiskLevel => {
  if (value >= 95) {
    return "low";
  }

  if (value >= 80) {
    return "medium";
  }

  return "high";
};

export class OverviewTable extends Component<{
  language: LanguageMode;
  overviewData: MaterialQualityOverviewModel[];
}> {
  render() {
    const { language, overviewData } = this.props;

    const t = getDictionary(language).testingOverview;

    return (
      <div className="min-w-0 overflow-x-auto">
        <table className="w-full min-w-[760px] border-collapse text-left text-sm">
          <thead>
            <tr className="bg-[var(--table-header)] text-[var(--table-header-foreground)]">
              <th className="border border-separator px-4 py-3 font-bold">
                {t.testName}
              </th>
              <th className="border border-separator px-4 py-3 text-center font-bold">
                {t.coverage}
              </th>
              <th className="border border-separator px-4 py-3 text-right font-bold">
                {t.inspectedCount}
              </th>
              <th className="border border-separator px-4 py-3 text-right font-bold">
                {t.average}
              </th>
            </tr>
          </thead>
          <tbody>
            {overviewData.map((item, index) => {
              const coverageRisk = getCoverageRisk(item.coveragePercent);

              return (
                <tr
                  key={item.testName}
                  className={
                    index % 2 === 0 ? "bg-surface-secondary/60" : "bg-surface"
                  }
                >
                  <td className="border border-separator px-4 py-3 text-lg font-bold text-[var(--table-header)]">
                    {item.testName}
                  </td>
                  <td className="border border-separator px-4 py-3 text-center">
                    <span
                      className={clsx(
                        "inline-flex min-w-20 justify-center rounded-md px-3 py-1 text-sm font-bold tabular-nums ring-1",
                        riskBadgeClassName[coverageRisk],
                      )}
                    >
                      {formatCoverageValue(item.coveragePercent)}%
                    </span>
                  </td>
                  <td className="border border-separator px-4 py-3 text-right text-base font-bold tabular-nums">
                    {numberFormatter.format(item.inspectedCount)}
                  </td>
                  <td className="border border-separator px-4 py-3 text-right text-base font-bold tabular-nums">
                    {item.inspectedCount > 0
                      ? formatTestAverageValue(item.testName, item.averageValue)
                      : "-"}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    );
  }
}

export class FactoryTable extends Component<{
  factoryData: MaterialTestingFactoryOverviewModel[];
  language: LanguageMode;
  overviewData: MaterialQualityOverviewModel[];
}> {
  render() {
    const { factoryData, language, overviewData } = this.props;

    const t = getDictionary(language).testingOverview;
    const testRows =
      overviewData.length > 0
        ? overviewData.map((item) => item.testName)
        : (factoryData[0]?.tests.map((item) => item.testName) ?? []);

    return (
      <div className="min-w-0 overflow-x-auto">
        <table className="w-full min-w-[1080px] border-collapse text-left text-sm">
          <thead>
            <tr className="bg-[var(--table-header)] text-[var(--table-header-foreground)]">
              <th className="sticky left-0 z-10 border border-separator bg-[var(--table-header)] px-4 py-3 font-bold">
                {t.testName}
              </th>
              {factoryData.map((factory) => (
                <th
                  key={factory.factoryCode}
                  className="min-w-36 border border-separator px-4 py-3 text-center font-bold"
                >
                  <span className="block leading-snug">
                    {factory.factoryLabel}
                  </span>
                  <span className="mt-1 block text-xs font-semibold opacity-75">
                    {t.tested}{" "}
                    {numberFormatter.format(factory.testedDocumentCount)}{" "}
                    {t.documentsUnit}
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
                    "sticky left-0 z-10 border border-separator px-4 py-3 text-lg font-bold text-[var(--table-header)]",
                    index % 2 === 0 ? "bg-surface-secondary" : "bg-surface",
                  )}
                >
                  {testName}
                </td>
                {factoryData.map((factory) => {
                  const item = factory.tests.find(
                    (test) => test.testName === testName,
                  );
                  const inspectedCount = item?.inspectedCount ?? 0;
                  const coveragePercent = item?.coveragePercent ?? 0;
                  const coverageRisk = getCoverageRisk(coveragePercent);

                  return (
                    <td
                      key={`${factory.factoryCode}-${testName}`}
                      className="border border-separator px-4 py-3 text-center"
                      title={`${item?.testName ?? testName}: ${numberFormatter.format(
                        inspectedCount,
                      )}/${numberFormatter.format(factory.testedDocumentCount)} ${t.documentsUnit}`}
                    >
                      {inspectedCount > 0 ? (
                        <span
                          className={clsx(
                            "inline-flex min-w-20 justify-center rounded-md px-3 py-1 text-sm font-bold tabular-nums ring-1",
                            riskBadgeClassName[coverageRisk],
                          )}
                        >
                          {formatCoverageValue(coveragePercent)}%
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
}

export class VendorTable extends Component<{
  language: LanguageMode;
  overviewData: MaterialQualityOverviewModel[];
  vendorData: MaterialTestingVendorOverviewModel[];
}> {
  render() {
    const { language, overviewData, vendorData } = this.props;

    const t = getDictionary(language).testingOverview;
    const testRows =
      overviewData.length > 0
        ? overviewData.map((item) => item.testName)
        : (vendorData[0]?.tests.map((item) => item.testName) ?? []);

    return (
      <div className="min-w-0 overflow-x-auto">
        <table className="w-full min-w-[1120px] border-collapse text-left text-sm">
          <thead>
            <tr className="bg-[var(--table-header)] text-[var(--table-header-foreground)]">
              <th className="sticky left-0 z-10 border border-separator bg-[var(--table-header)] px-4 py-3 font-bold">
                {getDictionary(language).qualityMetrics.vendor}
              </th>
              <th className="border border-separator px-4 py-3 text-right font-bold">
                {t.tested}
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
            {vendorData.map((vendor, index) => (
              <tr
                key={vendor.vendorKey}
                className={
                  index % 2 === 0 ? "bg-surface-secondary/60" : "bg-surface"
                }
              >
                <td
                  className={clsx(
                    "sticky left-0 z-10 border border-separator px-4 py-3 font-bold text-[var(--table-header)]",
                    index % 2 === 0 ? "bg-surface-secondary" : "bg-surface",
                  )}
                >
                  <span className="block max-w-[22rem] truncate">
                    {vendor.vendorName}
                  </span>
                  <span className="mt-1 block text-xs font-semibold text-muted">
                    {numberFormatter.format(vendor.totalCount)} {t.documentsUnit}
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
                  const coverageRisk = getCoverageRisk(coveragePercent);

                  return (
                    <td
                      key={`${vendor.vendorKey}-${testName}`}
                      className="border border-separator px-4 py-3 text-center"
                      title={`${item?.testName ?? testName}: ${t.tested} ${numberFormatter.format(
                        inspectedCount,
                      )}/${numberFormatter.format(vendor.testedDocumentCount)} ${t.documentsUnit}`}
                    >
                      {inspectedCount > 0 ? (
                        <span
                          className={clsx(
                            "inline-flex min-w-20 justify-center rounded-md px-3 py-1 text-sm font-bold tabular-nums ring-1",
                            riskBadgeClassName[coverageRisk],
                          )}
                        >
                          {formatCoverageValue(coveragePercent)}%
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
}
