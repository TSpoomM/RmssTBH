"use client";

import type {
  AreaMaterialVolumeModel,
  ProvinceMaterialVolumeModel,
} from "@/src/core/models/dashboard/provinceMaterialVolume.model";
import type { LanguageMode } from "@/src/lib/navigation";

import { Component } from "react";
import Link from "next/link";
import clsx from "clsx";

import { StackedBarChart } from "@/src/components/charts/stackedBarChart";
import { Panel, PanelHeader } from "@/src/components/layout/panel";
import { getDictionary } from "@/src/i18n/dictionary";
import { buildDashboardModeHref, type AreaMode } from "@/src/lib/dashboardMode";
import { buildStackedBarData } from "@/src/lib/chartData";

type MaterialSourceVolumeChartProps = {
  language: LanguageMode;
  mode: AreaMode;
  searchParams: Record<string, string | string[] | undefined>;
  materialVolumeByProvince: ProvinceMaterialVolumeModel[];
  materialVolumeByDistrict: AreaMaterialVolumeModel[];
  materialVolumeBySubdistrict: AreaMaterialVolumeModel[];
  maxAreas?: number;
};

export class MaterialSourceVolumeChart extends Component<MaterialSourceVolumeChartProps> {
  private renderModeButton(label: string, mode: AreaMode) {
    const isActive = this.props.mode === mode;

    return (
      <Link
        key={mode}
        className={clsx(
          "rounded-md px-3 py-1.5 text-xs font-bold transition-colors sm:text-sm",
          isActive
            ? "bg-accent text-accent-foreground shadow-sm"
            : "text-muted hover:text-foreground",
        )}
        href={buildDashboardModeHref(
          "/purchasing",
          this.props.searchParams,
          mode,
          "province",
        )}
        prefetch={false}
        scroll={false}
      >
        {label}
      </Link>
    );
  }

  render() {
    const {
      language,
      mode,
      materialVolumeByProvince,
      materialVolumeByDistrict,
      materialVolumeBySubdistrict,
      maxAreas = 15,
    } = this.props;
    const t = getDictionary(language);
    const rows =
      mode === "province"
        ? materialVolumeByProvince.map((item) => ({
            category: item.provinceName,
            materialDescription: item.materialDescription,
            totalVolumeTon: item.totalVolumeTon,
          }))
        : (mode === "district"
            ? materialVolumeByDistrict
            : materialVolumeBySubdistrict
          ).map((item) => ({
            category:
              mode === "district"
                ? `${item.districtName} — ${item.provinceName}`
                : `${item.subdistrictName} — ${item.districtName} — ${item.provinceName}`,
            materialDescription: item.materialDescription,
            totalVolumeTon: item.totalVolumeTon,
          }));
    const totals = new Map<string, number>();

    rows.forEach((item) => {
      totals.set(
        item.category,
        (totals.get(item.category) ?? 0) + item.totalVolumeTon,
      );
    });

    const topAreas = Array.from(totals.entries())
      .sort(([, first], [, second]) => second - first)
      .slice(0, maxAreas)
      .map(([name]) => name);
    const chartData = buildStackedBarData(
      rows,
      topAreas,
      (item) => item.category,
      (item) => item.materialDescription,
      (item) => item.totalVolumeTon,
    );
    const titles = {
      province: t.pages.purchasing.provinceTitle,
      district: t.pages.purchasing.districtTitle,
      subdistrict: t.pages.purchasing.subdistrictTitle,
    };
    const descriptions = {
      province: t.pages.purchasing.provinceDescription,
      district: t.pages.purchasing.districtDescription,
      subdistrict: t.pages.purchasing.subdistrictDescription,
    };

    return (
      <Panel>
        <PanelHeader
          actions={
            <div className="inline-flex w-fit flex-wrap rounded-lg border border-separator bg-surface-secondary p-1">
              {this.renderModeButton(t.qualityMetrics.province, "province")}
              {this.renderModeButton(t.qualityMetrics.district, "district")}
              {this.renderModeButton(
                t.qualityMetrics.subdistrict,
                "subdistrict",
              )}
            </div>
          }
          description={descriptions[mode](maxAreas)}
          title={titles[mode]}
        />
        <StackedBarChart
          {...chartData}
          labelWidth={
            mode === "province" ? 170 : mode === "district" ? 270 : 370
          }
          language={language}
          valueSuffix={t.charts.tonSuffix}
        />
      </Panel>
    );
  }
}
