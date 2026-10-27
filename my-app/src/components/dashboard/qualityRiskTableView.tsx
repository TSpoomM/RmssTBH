"use client";

import { Component } from "react";
import clsx from "clsx";
import {
  nextTableSort,
  SortableTableHeader,
  sortTableRows,
  type TableSort,
} from "@/src/components/dashboard/sortableTableHeader";
import {
  getQualityRisk,
  type QualityMetricKey,
  type QualityRiskLevel,
} from "@/src/core/domain/qualityThresholds";
import type {
  MaterialQualityAreaType,
  MaterialQualityRiskModel,
} from "@/src/core/models/dashboard/qualityRisk.model";
import { getDictionary } from "@/src/i18n/dictionary";
import type { LanguageMode } from "@/src/lib/navigation";

type RiskLevel = QualityRiskLevel;

type QualityMetricConfig = {
  key: QualityMetricKey;
  label: string;
  maximumFractionDigits: number;
  minimumFractionDigits?: number;
};

// Metric abbreviations (DRC, Dirt, N2, ...) are lab test names, not UI text,
// so they stay the same in every language.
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

const riskBadgeClassName: Record<RiskLevel, string> = {
  low: "bg-success/10 text-success ring-success/20",
  medium: "bg-warning/12 text-warning ring-warning/25",
  high: "bg-danger/10 text-danger ring-danger/25",
};

const numberFormatter = new Intl.NumberFormat("th-TH", {
  maximumFractionDigits: 0,
});

const formatMetricValue = (
  item: MaterialQualityRiskModel,
  metric: QualityMetricConfig,
) =>
  new Intl.NumberFormat("th-TH", {
    maximumFractionDigits: 2,
    minimumFractionDigits: 2,
  }).format(item[metric.key]);

export class QualityRiskTableView extends Component<{
  language: LanguageMode;
  mode: MaterialQualityAreaType;
  rows: MaterialQualityRiskModel[];
}, { mode: MaterialQualityAreaType; sort: TableSort | null }> {
  state: { mode: MaterialQualityAreaType; sort: TableSort | null } = {
    mode: this.props.mode,
    sort: null,
  };

  private handleSort = (key: string) => {
    const currentSort = this.state.mode === this.props.mode ? this.state.sort : null;
    this.setState({ mode: this.props.mode, sort: nextTableSort(currentSort, key) });
  };

  render() {
    const { language, mode, rows } = this.props;

    const t = getDictionary(language).qualityMetrics;
    const sort = this.state.mode === mode ? this.state.sort : null;
    const sortedRows = sortTableRows(rows, sort, (row, key) => {
      if (key === "districtName") return row.districtName;
      if (key === "provinceName") return row.provinceName;
      if (key === "vendorName") return row.vendorName;
      if (key === "documentCount") return row.documentCount;
      return row[key as QualityMetricKey];
    });

    const getRowKey = (item: MaterialQualityRiskModel, index: number) => {
      if (item.areaType === "vendor") {
        return `${item.areaType}-${item.vendorName ?? "unknown"}-${index}`;
      }

      return `${item.areaType}-${item.provinceName}-${item.districtName ?? "all"}`;
    };

    return (
      <>
        <div className="min-w-0 overflow-x-auto">
          <table className="w-full min-w-[1180px] border-collapse text-left text-xs sm:text-sm">
            <thead>
              <tr className="bg-[var(--table-header)] text-[var(--table-header-foreground)]">
                {mode === "province" ? (
                  <SortableTableHeader className="border border-separator px-3 py-2 font-bold" label={t.province} onSort={this.handleSort} sort={sort} sortKey="provinceName" />
                ) : null}
                {mode === "district" ? (
                  <>
                    <SortableTableHeader className="border border-separator px-3 py-2 font-bold" label={t.district} onSort={this.handleSort} sort={sort} sortKey="districtName" />
                    <SortableTableHeader className="border border-separator px-3 py-2 font-bold" label={t.province} onSort={this.handleSort} sort={sort} sortKey="provinceName" />
                  </>
                ) : null}
                {mode === "vendor" ? (
                  <SortableTableHeader className="border border-separator px-3 py-2 font-bold" label={t.vendor} onSort={this.handleSort} sort={sort} sortKey="vendorName" />
                ) : null}
                <SortableTableHeader align="right" className="border border-separator px-3 py-2 font-bold" label={t.document} onSort={this.handleSort} sort={sort} sortKey="documentCount" />
                {metrics.map((metric) => (
                  <SortableTableHeader
                    key={metric.key}
                    align="center"
                    className="border border-separator px-3 py-2 text-center font-bold"
                    label={metric.label}
                    onSort={this.handleSort}
                    sort={sort}
                    sortKey={metric.key}
                  />
                ))}
              </tr>
            </thead>
            <tbody>
              {sortedRows.map((item, index) => (
                <tr
                  key={getRowKey(item, index)}
                  className={
                    index % 2 === 0 ? "bg-surface-secondary/60" : "bg-surface"
                  }
                >
                  {mode === "province" ? (
                    <td className="border border-separator px-3 py-2 font-bold text-[var(--table-header)]">
                      {item.provinceName}
                    </td>
                  ) : null}
                  {mode === "district" ? (
                    <>
                      <td className="border border-separator px-3 py-2 font-bold text-[var(--table-header)]">
                        {item.districtName ?? "-"}
                      </td>
                      <td className="border border-separator px-3 py-2 text-muted">
                        {item.provinceName}
                      </td>
                    </>
                  ) : null}
                  {mode === "vendor" ? (
                    <td className="border border-separator px-3 py-2 font-bold text-[var(--table-header)]">
                      <span className="block max-w-[28rem] truncate">
                        {item.vendorName ?? "-"}
                      </span>
                    </td>
                  ) : null}
                  <td className="border border-separator px-3 py-2 text-right tabular-nums">
                    {numberFormatter.format(item.documentCount)}
                  </td>
                  {metrics.map((metric) => {
                    const metricRisk = getQualityRisk(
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
                          {formatMetricValue(item, metric)}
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
          {mode === "vendor" ? t.footnoteVendor : t.footnoteArea}{" "}
          {t.footnoteRiskColor}
        </p>
      </>
    );
  }
}
