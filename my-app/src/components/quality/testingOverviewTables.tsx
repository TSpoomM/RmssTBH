"use client";

import type {
  MaterialQualityOverviewModel,
  MaterialTestingFactoryOverviewModel,
  MaterialTestingVendorOverviewModel,
} from "@/src/core/models/dashboard/qualityRisk.model";
import type { LanguageMode } from "@/src/lib/navigation";

import { Component } from "react";
import clsx from "clsx";

import { DataTable, type DataTableColumn } from "@/src/components/ui/dataTable";
import { getDictionary } from "@/src/i18n/dictionary";

type RiskLevel = "low" | "medium" | "high";
const riskBadgeClassName: Record<RiskLevel, string> = {
  low: "bg-success/10 text-success ring-success/20",
  medium: "bg-warning/12 text-warning ring-warning/25",
  high: "bg-danger/10 text-danger ring-danger/25",
};
const numberFormatter = new Intl.NumberFormat("th-TH", {
  maximumFractionDigits: 0,
});
const decimalFormatter = new Intl.NumberFormat("th-TH", {
  maximumFractionDigits: 2,
  minimumFractionDigits: 2,
});
const getCoverageRisk = (value: number): RiskLevel =>
  value >= 95 ? "low" : value >= 80 ? "medium" : "high";

const coverageBadge = (value: number) => (
  <span
    className={clsx(
      "inline-flex min-w-20 justify-center rounded-md px-3 py-1 text-sm font-bold tabular-nums ring-1",
      riskBadgeClassName[getCoverageRisk(value)],
    )}
  >
    {decimalFormatter.format(value)}%
  </span>
);

export class OverviewTable extends Component<{
  language: LanguageMode;
  overviewData: MaterialQualityOverviewModel[];
}> {
  render() {
    const { language, overviewData } = this.props;
    const t = getDictionary(language).testingOverview;
    const columns: DataTableColumn<MaterialQualityOverviewModel>[] = [
      {
        key: "testName",
        label: t.testName,
        sortValue: (row) => row.testName,
        cellClassName: "text-lg font-bold text-[var(--table-header)]",
        render: (row) => row.testName,
      },
      {
        key: "coverage",
        label: t.coverage,
        align: "center",
        cellClassName: "text-center",
        sortValue: (row) => row.coveragePercent,
        render: (row) => coverageBadge(row.coveragePercent),
      },
      {
        key: "average",
        label: t.average,
        align: "right",
        cellClassName: "text-right text-base font-bold tabular-nums",
        sortValue: (row) => (row.inspectedCount > 0 ? row.averageValue : null),
        render: (row) =>
          row.inspectedCount > 0
            ? decimalFormatter.format(row.averageValue)
            : "-",
      },
    ];

    return (
      <DataTable
        columns={columns}
        defaultCellClassName="px-4 py-3"
        minWidth={760}
        rowKey={(row) => row.testName}
        rows={overviewData}
      />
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
    const columns: DataTableColumn<string>[] = [
      {
        key: "testName",
        label: t.testName,
        sortValue: (testName) => testName,
        headerClassName: "sticky left-0 z-10 bg-[var(--table-header)]",
        cellClassName:
          "sticky left-0 z-10 bg-surface text-lg font-bold text-[var(--table-header)]",
        render: (testName) => testName,
      },
      ...factoryData.map((factory) => ({
        key: factory.factoryCode,
        label: (
          <>
            <span className="block leading-snug">{factory.factoryLabel}</span>
            <span className="mt-1 block text-xs font-semibold opacity-75">
              {t.totalDocuments} {numberFormatter.format(factory.totalCount)}{" "}
              {t.documentsUnit}
            </span>
          </>
        ),
        align: "center" as const,
        headerClassName: "min-w-36",
        cellClassName: "text-center",
        sortValue: (testName: string) => {
          const test = factory.tests.find((item) => item.testName === testName);

          return test?.inspectedCount ? test.coveragePercent : null;
        },
        render: (testName: string) => {
          const test = factory.tests.find((item) => item.testName === testName);

          return (
            <span
              title={`${testName}: ${numberFormatter.format(test?.inspectedCount ?? 0)}/${numberFormatter.format(factory.totalCount)} ${t.documentsUnit}`}
            >
              {test?.inspectedCount ? (
                coverageBadge(test.coveragePercent)
              ) : (
                <span className="text-sm font-semibold text-muted">-</span>
              )}
            </span>
          );
        },
      })),
    ];

    return (
      <DataTable
        columns={columns}
        defaultCellClassName="px-4 py-3"
        minWidth={1080}
        rowKey={(row) => row}
        rows={testRows}
      />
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
    const dictionary = getDictionary(language);
    const t = dictionary.testingOverview;
    const testRows =
      overviewData.length > 0
        ? overviewData.map((item) => item.testName)
        : (vendorData[0]?.tests.map((item) => item.testName) ?? []);
    const columns: DataTableColumn<MaterialTestingVendorOverviewModel>[] = [
      {
        key: "vendorName",
        label: dictionary.qualityMetrics.vendor,
        sortValue: (row) => row.vendorName,
        headerClassName: "sticky left-0 z-10 bg-[var(--table-header)]",
        cellClassName:
          "sticky left-0 z-10 bg-surface font-bold text-[var(--table-header)]",
        render: (row) => (
          <>
            <span className="block max-w-[22rem] truncate">
              {row.vendorName}
            </span>
            <span className="mt-1 block text-xs font-semibold text-muted">
              {numberFormatter.format(row.totalCount)} {t.documentsUnit}
            </span>
          </>
        ),
      },
      ...testRows.map((testName) => ({
        key: testName,
        label: testName,
        align: "center" as const,
        headerClassName: "min-w-28",
        cellClassName: "text-center",
        sortValue: (row: MaterialTestingVendorOverviewModel) => {
          const test = row.tests.find((item) => item.testName === testName);

          return test?.inspectedCount ? test.coveragePercent : null;
        },
        render: (row: MaterialTestingVendorOverviewModel) => {
          const test = row.tests.find((item) => item.testName === testName);

          return (
            <span
              title={`${testName}: ${t.tested} ${numberFormatter.format(test?.inspectedCount ?? 0)}/${numberFormatter.format(row.totalCount)} ${t.documentsUnit}`}
            >
              {test?.inspectedCount ? (
                coverageBadge(test.coveragePercent)
              ) : (
                <span className="text-sm font-semibold text-muted">-</span>
              )}
            </span>
          );
        },
      })),
    ];

    return (
      <DataTable
        columns={columns}
        defaultCellClassName="px-4 py-3"
        minWidth={1120}
        rowKey={(row) => row.vendorKey}
        rows={vendorData}
      />
    );
  }
}
