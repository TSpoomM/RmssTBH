"use client";

import type {
  MaterialQualityAreaType,
  MaterialQualityRiskModel,
} from "@/src/core/models/dashboard/qualityRisk.model";
import type { LanguageMode } from "@/src/lib/navigation";

import { Component } from "react";
import clsx from "clsx";

import {
  getQualityRisk,
  type QualityMetricKey,
  type QualityRiskLevel,
} from "@/src/core/domain/qualityThresholds";
import { DataTable, type DataTableColumn } from "@/src/components/ui/dataTable";
import { getDictionary } from "@/src/i18n/dictionary";

const metrics: { key: QualityMetricKey; label: string }[] = [
  { key: "drc", label: "DRC" },
  { key: "dirt", label: "Dirt" },
  { key: "n2", label: "N2" },
  { key: "p0", label: "P0" },
  { key: "p30", label: "P30" },
  { key: "pri", label: "PRI" },
  { key: "mv", label: "MV" },
  { key: "ash", label: "Ash" },
];

const riskBadgeClassName: Record<QualityRiskLevel, string> = {
  low: "bg-success/10 text-success ring-success/20",
  medium: "bg-warning/12 text-warning ring-warning/25",
  high: "bg-danger/10 text-danger ring-danger/25",
};
const numberFormatter = new Intl.NumberFormat("th-TH", {
  maximumFractionDigits: 0,
});
const metricFormatter = new Intl.NumberFormat("th-TH", {
  maximumFractionDigits: 2,
  minimumFractionDigits: 2,
});

export class QualityRiskTableView extends Component<{
  language: LanguageMode;
  mode: MaterialQualityAreaType;
  rows: MaterialQualityRiskModel[];
}> {
  render() {
    const { language, mode, rows } = this.props;
    const t = getDictionary(language).qualityMetrics;
    const documentLine = (row: MaterialQualityRiskModel) => (
      <span className="mt-1 block text-xs font-semibold text-muted">
        {numberFormatter.format(row.documentCount)} {t.document}
      </span>
    );
    const nameColumn = (
      key: "provinceName" | "districtName" | "subdistrictName" | "vendorName",
      label: string,
    ): DataTableColumn<MaterialQualityRiskModel> => ({
      key,
      label,
      sortValue: (row) => row[key],
      cellClassName: "font-bold text-[var(--table-header)]",
      headerClassName: mode === "vendor" ? "w-[320px]" : undefined,
      render: (row) => (
        <>
          <span className={clsx("block", key === "vendorName" && "truncate")}>
            {row[key] ?? "-"}
          </span>
          {documentLine(row)}
        </>
      ),
    });
    const columns: DataTableColumn<MaterialQualityRiskModel>[] = [];

    if (mode === "province") {
      columns.push(nameColumn("provinceName", t.province));
    } else if (mode === "district") {
      columns.push(nameColumn("districtName", t.district));
      columns.push({
        key: "provinceName",
        label: t.province,
        sortValue: (row) => row.provinceName,
        cellClassName: "text-muted",
        render: (row) => row.provinceName,
      });
    } else if (mode === "subdistrict") {
      columns.push(nameColumn("subdistrictName", t.subdistrict));
      columns.push({
        key: "districtName",
        label: t.district,
        sortValue: (row) => row.districtName,
        cellClassName: "text-muted",
        render: (row) => row.districtName ?? "-",
      });
      columns.push({
        key: "provinceName",
        label: t.province,
        sortValue: (row) => row.provinceName,
        cellClassName: "text-muted",
        render: (row) => row.provinceName,
      });
    } else {
      columns.push(nameColumn("vendorName", t.vendor));
    }

    columns.push(
      ...metrics.map(({ key, label }) => ({
        key,
        label,
        align: "center" as const,
        cellClassName: "px-2 text-center",
        sortValue: (row: MaterialQualityRiskModel) => row[key],
        render: (row: MaterialQualityRiskModel) => (
          <span
            className={clsx(
              "inline-flex min-w-14 justify-center rounded-md px-2 py-0.5 text-xs font-bold tabular-nums ring-1 sm:text-sm",
              riskBadgeClassName[getQualityRisk(key, row[key])],
            )}
          >
            {metricFormatter.format(row[key])}
          </span>
        ),
      })),
    );

    return (
      <>
        <DataTable
          key={mode}
          className={clsx(
            "text-xs sm:text-sm",
            mode === "vendor" && "table-fixed",
          )}
          columns={columns}
          minWidth={mode === "subdistrict" ? 1320 : 1180}
          rowKey={(row, index) =>
            mode === "vendor"
              ? `${row.vendorName ?? "unknown"}-${index}`
              : `${row.provinceName}-${row.districtName ?? "all"}-${row.subdistrictName ?? "all"}`
          }
          rowLimit={10}
          rows={rows}
        />
        <p className="text-xs italic leading-6 text-muted sm:text-sm">
          {mode === "vendor" ? t.footnoteVendor : t.footnoteArea}{" "}
          {t.footnoteRiskColor}
        </p>
      </>
    );
  }
}
