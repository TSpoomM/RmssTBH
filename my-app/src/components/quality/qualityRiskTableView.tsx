"use client";

import type {
  MaterialQualityAreaType,
  MaterialQualityRiskModel,
} from "@/src/core/models/dashboard/qualityRisk.model";
import type { LanguageMode } from "@/src/lib/navigation";

import { Component } from "react";
import clsx from "clsx";

import { DataTable, type DataTableColumn } from "@/src/components/ui/dataTable";
import { getDictionary } from "@/src/i18n/dictionary";

type QualityMetricKey =
  | "drc"
  | "dirt"
  | "n2"
  | "p0"
  | "p30"
  | "pri"
  | "mv"
  | "ash";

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
      key:
        | "regionName"
        | "provinceName"
        | "districtName"
        | "subdistrictName"
        | "vendorName",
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

    if (mode === "region") {
      columns.push(nameColumn("regionName", t.region));
    } else if (mode === "province") {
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
        // Plain values: no thresholds are agreed yet to colour them by.
        render: (row: MaterialQualityRiskModel) => (
          <span className="text-xs font-bold tabular-nums sm:text-sm">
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
              : `${row.regionName ?? "all"}-${row.provinceName}-${row.districtName ?? "all"}-${row.subdistrictName ?? "all"}`
          }
          rowLimit={10}
          rows={rows}
        />
        <p className="text-xs italic leading-6 text-muted sm:text-sm">
          {mode === "vendor" ? t.footnoteVendor : t.footnoteArea}
        </p>
      </>
    );
  }
}
