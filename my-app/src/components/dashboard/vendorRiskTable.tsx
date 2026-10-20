"use client";

import { Component } from "react";
import clsx from "clsx";
import { Panel, PanelHeader } from "@/src/components/layout/panel";
import type {
  VendorDependencyRiskLevel,
  VendorDependencyRiskModel,
} from "@/src/core/models/dashboard/vendorRisk.model";
import { getDictionary } from "@/src/i18n/dictionary";
import type { LanguageMode } from "@/src/lib/navigation";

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

    return (
      <Panel>
        <PanelHeader
          description={this.props.description ?? t.tableDescription}
          title={this.props.title ?? t.tableTitle}
        />

        <div className="min-w-0 overflow-x-auto">
          <table className="w-full min-w-[900px] border-collapse text-left text-sm">
            <thead>
              <tr className="bg-[var(--table-header)] text-[var(--table-header-foreground)]">
                <th className="border border-separator px-4 py-3 font-bold">
                  {t.tableFactory}
                </th>
                <th className="border border-separator px-4 py-3 font-bold">
                  {t.tableTopVendor}
                </th>
                <th className="border border-separator px-4 py-3 text-center font-bold">
                  {t.tableTopVendorShare}
                </th>
                <th className="border border-separator px-4 py-3 text-center font-bold">
                  {t.tableRiskLevel}
                </th>
              </tr>
            </thead>
            <tbody>
              {this.props.data.map((item, index) => (
                <tr
                  key={item.factoryCode}
                  className={
                    index % 2 === 0 ? "bg-surface-secondary/60" : "bg-surface"
                  }
                >
                  <td className="border border-separator px-4 py-3 font-bold text-[var(--table-header)]">
                    {item.factoryLabel}
                  </td>
                  <td className="border border-separator px-4 py-3">
                    <span className="block max-w-[28rem] truncate">
                      {item.topVendor}
                    </span>
                  </td>
                  <td className="border border-separator px-4 py-3 text-center tabular-nums">
                    {percentFormatter.format(item.topVendorShare)}%
                  </td>
                  <td
                    className={clsx(
                      "border border-separator px-4 py-3 text-center font-bold",
                      riskClassName[item.riskLevel],
                    )}
                  >
                    {riskLabel[item.riskLevel]}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <p className="text-xs italic leading-6 text-muted sm:text-sm">
          {t.footnote}
        </p>
      </Panel>
    );
  }
}
