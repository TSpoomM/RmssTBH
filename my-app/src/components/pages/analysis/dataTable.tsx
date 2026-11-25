"use client";

import type { AnalysisMetricModel } from "@/src/core/models/analysis";
import type { AnalysisDataset } from "@/src/core/models/analysis";
import type { LanguageMode } from "@/src/lib/navigation";

import { Component } from "react";

import { DataTable, type DataTableColumn } from "@/src/components/ui/dataTable";
import { formatMaterialLabel } from "@/src/core/domain/materialLabel";
import { MaterialLabel } from "@/src/components/ui/materialLabel";
import {
  formatMetricValue,
  getMetricUnitText,
} from "@/src/components/pages/analysis/metricPresentation";
import { getDictionary } from "@/src/i18n/dictionary";

type AnalysisDataTableProps = {
  dataset: AnalysisDataset;
  language: LanguageMode;
  metric: AnalysisMetricModel;
};

const headerClassName =
  "bg-[var(--table-header)] text-[var(--table-header-foreground)]";

export class AnalysisDataTable extends Component<AnalysisDataTableProps> {
  render() {
    const { dataset, language, metric } = this.props;
    const t = getDictionary(language).analysis.dataTable;
    const unit = getMetricUnitText(metric.unit, language);

    // A report part draws its own tables.
    if (dataset.kind === "report") return null;

    if (dataset.kind === "ranking") {
      const rows = dataset.items.map((item, index) => ({
        ...item,
        rank: index + 1,
      }));
      const columns: DataTableColumn<(typeof rows)[number]>[] = [
        {
          key: "rank",
          label: t.rank,
          align: "center",
          headerClassName: `${headerClassName} w-16`,
          cellClassName: "text-center tabular-nums text-muted",
          sortValue: (row) => row.rank,
          render: (row) => row.rank,
        },
        {
          key: "item",
          label: t.item,
          headerClassName,
          cellClassName: "font-semibold",
          sortValue: (row) => row.name,
          render: (row) => (
            <span
              className="block max-w-[26rem] truncate"
              title={formatMaterialLabel(row.name)}
            >
              <MaterialLabel name={row.name} />
            </span>
          ),
        },
        {
          key: "value",
          label: unit ? t.valueWithUnit(unit) : t.value,
          align: "right",
          headerClassName,
          cellClassName: "text-right font-bold tabular-nums",
          sortValue: (row) => row.value,
          render: (row) => formatMetricValue(metric, row.value, language),
        },
      ];

      return (
        <DataTable
          columns={columns}
          defaultCellClassName="px-3 py-2.5"
          minWidth={420}
          rowKey={(row) => row.name}
          rows={rows}
        />
      );
    }

    const rows = dataset.categories.map((category, index) => ({
      category,
      index,
    }));
    const columns: DataTableColumn<(typeof rows)[number]>[] = [
      {
        key: "month",
        // Over time, or what a custom chart compares by.
        label: metric.query
          ? getDictionary(language).analysis.builder.dimensions[metric.query.by]
          : t.month,
        headerClassName,
        cellClassName: "font-semibold",
        sortValue: (row) => row.category,
        render: (row) => row.category,
      },
      ...dataset.series.map((entry, seriesIndex) => ({
        key: `series-${seriesIndex}`,
        label: <MaterialLabel name={entry.name} />,
        align: "right" as const,
        headerClassName,
        cellClassName: "text-right tabular-nums",
        sortValue: (row: (typeof rows)[number]) => entry.data[row.index],
        render: (row: (typeof rows)[number]) =>
          formatMetricValue(
            entry.unit ? { ...metric, unit: entry.unit } : metric,
            entry.data[row.index] ?? null,
            language,
          ),
      })),
    ];

    return (
      <DataTable
        columns={columns}
        defaultCellClassName="px-3 py-2.5"
        minWidth={520}
        rowKey={(row) => row.category}
        rows={rows}
      />
    );
  }
}
