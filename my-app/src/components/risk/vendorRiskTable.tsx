"use client";

import type {
  VendorDependencyRiskLevel,
  VendorDependencyRiskModel,
} from "@/src/core/models/dashboard/vendorRisk.model";
import type { LanguageMode } from "@/src/lib/navigation";

import { Component } from "react";

import { Panel, PanelHeader } from "@/src/components/layout/panel";
import { DataTable, type DataTableColumn } from "@/src/components/ui/dataTable";
import { getDictionary } from "@/src/i18n/dictionary";

type VendorDependencyRiskTableProps = {
  data: VendorDependencyRiskModel[];
  description?: string;
  language: LanguageMode;
  title?: string;
};

const percentFormatter = new Intl.NumberFormat("th-TH", {
  maximumFractionDigits: 2,
  minimumFractionDigits: 2,
});

export class VendorDependencyRiskTable extends Component<VendorDependencyRiskTableProps> {
  render() {
    const { language } = this.props;
    const t = getDictionary(language).pages.risk;
    const riskLabel: Record<VendorDependencyRiskLevel, string> = {
      low: t.riskLow,
      medium: t.riskMedium,
      high: t.riskHigh,
    };
    const riskClassName: Record<VendorDependencyRiskLevel, string> = {
      low: "text-success",
      medium: "text-warning",
      high: "text-danger",
    };
    const columns: DataTableColumn<VendorDependencyRiskModel>[] = [
      {
        key: "factory",
        label: t.tableFactory,
        sortValue: (row) => row.factoryLabel,
        render: (row) => (
          <span className="font-bold text-[var(--table-header)]">
            {row.factoryLabel}
          </span>
        ),
      },
      {
        key: "vendor",
        label: t.tableTopVendor,
        sortValue: (row) => row.topVendor,
        render: (row) => (
          <span className="block max-w-[28rem] truncate">{row.topVendor}</span>
        ),
      },
      {
        key: "share",
        label: t.tableTopVendorShare,
        align: "center",
        cellClassName: "text-center tabular-nums",
        sortValue: (row) => row.topVendorShare,
        render: (row) => `${percentFormatter.format(row.topVendorShare)}%`,
      },
      {
        key: "risk",
        label: t.tableRiskLevel,
        align: "center",
        cellClassName: "text-center font-bold",
        sortValue: (row) => ({ low: 0, medium: 1, high: 2 })[row.riskLevel],
        render: (row) => (
          <span className={riskClassName[row.riskLevel]}>
            {riskLabel[row.riskLevel]}
          </span>
        ),
      },
    ];

    return (
      <Panel>
        <PanelHeader
          description={this.props.description ?? t.tableDescription}
          title={this.props.title ?? t.tableTitle}
        />

        <DataTable
          columns={columns}
          defaultCellClassName="px-4 py-3"
          minWidth={900}
          rowKey={(row) => row.factoryCode}
          rows={this.props.data}
        />

        <p className="text-xs italic leading-6 text-muted sm:text-sm">
          {t.footnote}
        </p>
      </Panel>
    );
  }
}
