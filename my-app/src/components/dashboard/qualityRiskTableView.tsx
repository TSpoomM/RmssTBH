"use client";

import { Component } from "react";
import clsx from "clsx";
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
}> {
  render() {
    const { language, mode, rows } = this.props;

    const t = getDictionary(language).qualityMetrics;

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
                  <th className="border border-separator px-3 py-2 font-bold">
                    {t.province}
                  </th>
                ) : null}
                {mode === "district" ? (
                  <>
                    <th className="border border-separator px-3 py-2 font-bold">
                      {t.district}
                    </th>
                    <th className="border border-separator px-3 py-2 font-bold">
                      {t.province}
                    </th>
                  </>
                ) : null}
                {mode === "vendor" ? (
                  <th className="border border-separator px-3 py-2 font-bold">
                    {t.vendor}
                  </th>
                ) : null}
                <th className="border border-separator px-3 py-2 text-right font-bold">
                  {t.document}
                </th>
                <th className="border border-separator px-3 py-2 text-right font-bold">
                  {t.tested}
                </th>
                {metrics.map((metric) => (
                  <th
                    key={metric.key}
                    aria-sort={metric.key === "drc" ? "descending" : undefined}
                    className="border border-separator px-3 py-2 text-center font-bold"
                  >
                    {metric.label}{metric.key === "drc" ? " ↓" : ""}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((item, index) => (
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
                  <td className="border border-separator px-3 py-2 text-right tabular-nums">
                    {numberFormatter.format(item.testedDocumentCount)}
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
