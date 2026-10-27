"use client";

import { Component } from "react";
import clsx from "clsx";
import {
  nextTableSort,
  SortableTableHeader,
  sortTableRows,
  type TableSort,
} from "@/src/components/dashboard/sortableTableHeader";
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
}, { sort: TableSort | null }> {
  state: { sort: TableSort | null } = { sort: null };

  private handleSort = (key: string) => {
    this.setState((state) => ({ sort: nextTableSort(state.sort, key) }));
  };

  render() {
    const { language, overviewData } = this.props;

    const t = getDictionary(language).testingOverview;
    const sortedRows = sortTableRows(overviewData, this.state.sort, (row, key) => {
      if (key === "testName") return row.testName;
      if (key === "coveragePercent") return row.coveragePercent;
      return row.inspectedCount > 0 ? row.averageValue : null;
    });

    return (
      <div className="min-w-0 overflow-x-auto">
        <table className="w-full min-w-[760px] border-collapse text-left text-sm">
          <thead>
            <tr className="bg-[var(--table-header)] text-[var(--table-header-foreground)]">
              <SortableTableHeader className="border border-separator px-4 py-3 font-bold" label={t.testName} onSort={this.handleSort} sort={this.state.sort} sortKey="testName" />
              <SortableTableHeader align="center" className="border border-separator px-4 py-3 font-bold" label={t.coverage} onSort={this.handleSort} sort={this.state.sort} sortKey="coveragePercent" />
              <SortableTableHeader align="right" className="border border-separator px-4 py-3 font-bold" label={t.average} onSort={this.handleSort} sort={this.state.sort} sortKey="averageValue" />
            </tr>
          </thead>
          <tbody>
            {sortedRows.map((item, index) => {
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
}, { sort: TableSort | null }> {
  state: { sort: TableSort | null } = { sort: null };

  private handleSort = (key: string) => {
    this.setState((state) => ({ sort: nextTableSort(state.sort, key) }));
  };

  render() {
    const { factoryData, language, overviewData } = this.props;

    const t = getDictionary(language).testingOverview;
    const testRows =
      overviewData.length > 0
        ? overviewData.map((item) => item.testName)
        : (factoryData[0]?.tests.map((item) => item.testName) ?? []);
    const sortedTestRows = sortTableRows(testRows, this.state.sort, (testName, key) => {
      if (key === "testName") return testName;
      const test = factoryData.find((factory) => factory.factoryCode === key)
        ?.tests.find((item) => item.testName === testName);
      return test?.inspectedCount ? test.coveragePercent : null;
    });

    return (
      <div className="min-w-0 overflow-x-auto">
        <table className="w-full min-w-[1080px] border-collapse text-left text-sm">
          <thead>
            <tr className="bg-[var(--table-header)] text-[var(--table-header-foreground)]">
              <SortableTableHeader className="sticky left-0 z-10 border border-separator bg-[var(--table-header)] px-4 py-3 font-bold" label={t.testName} onSort={this.handleSort} sort={this.state.sort} sortKey="testName" />
              {factoryData.map((factory) => (
                <SortableTableHeader
                  key={factory.factoryCode}
                  align="center"
                  className="min-w-36 border border-separator px-4 py-3 text-center font-bold"
                  sortKey={factory.factoryCode}
                  sort={this.state.sort}
                  onSort={this.handleSort}
                  label={<span><span className="block leading-snug">
                    {factory.factoryLabel}
                  </span>
                  <span className="mt-1 block text-xs font-semibold opacity-75">
                    {t.totalDocuments}{" "}
                    {numberFormatter.format(factory.totalCount)}{" "}
                    {t.documentsUnit}
                  </span></span>}
                />
              ))}
            </tr>
          </thead>
          <tbody>
            {sortedTestRows.map((testName, index) => (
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
                      )}/${numberFormatter.format(factory.totalCount)} ${t.documentsUnit}`}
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
}, { sort: TableSort | null }> {
  state: { sort: TableSort | null } = { sort: null };

  private handleSort = (key: string) => {
    this.setState((state) => ({ sort: nextTableSort(state.sort, key) }));
  };

  render() {
    const { language, overviewData, vendorData } = this.props;

    const t = getDictionary(language).testingOverview;
    const testRows =
      overviewData.length > 0
        ? overviewData.map((item) => item.testName)
        : (vendorData[0]?.tests.map((item) => item.testName) ?? []);
    const sortedVendors = sortTableRows(vendorData, this.state.sort, (vendor, key) => {
      if (key === "vendorName") return vendor.vendorName;
      const test = vendor.tests.find((item) => item.testName === key);
      return test?.inspectedCount ? test.coveragePercent : null;
    });

    return (
      <div className="min-w-0 overflow-x-auto">
        <table className="w-full min-w-[1120px] border-collapse text-left text-sm">
          <thead>
            <tr className="bg-[var(--table-header)] text-[var(--table-header-foreground)]">
              <SortableTableHeader className="sticky left-0 z-10 border border-separator bg-[var(--table-header)] px-4 py-3 font-bold" label={getDictionary(language).qualityMetrics.vendor} onSort={this.handleSort} sort={this.state.sort} sortKey="vendorName" />
              {testRows.map((testName) => (
                <SortableTableHeader
                  key={testName}
                  align="center"
                  className="min-w-28 border border-separator px-4 py-3 text-center font-bold"
                  label={testName}
                  onSort={this.handleSort}
                  sort={this.state.sort}
                  sortKey={testName}
                />
              ))}
            </tr>
          </thead>
          <tbody>
            {sortedVendors.map((vendor, index) => (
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
                      )}/${numberFormatter.format(vendor.totalCount)} ${t.documentsUnit}`}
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
