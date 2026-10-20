"use client";

import { Component } from "react";
import { StackedBarChart } from "@/src/components/charts/stackedBarChart";
import { Panel, PanelHeader } from "@/src/components/layout/panel";
import type { ProvinceMaterialVolumeModel } from "@/src/core/models/dashboard/provinceMaterialVolume.model";
import { getDictionary } from "@/src/i18n/dictionary";
import { buildStackedBarData } from "@/src/lib/chartData";
import type { LanguageMode } from "@/src/lib/navigation";

type ProvinceSourceVolumeChartProps = {
  language: LanguageMode;
  materialVolumeByProvince: ProvinceMaterialVolumeModel[];
  maxProvinces?: number;
};

export class ProvinceSourceVolumeChart extends Component<ProvinceSourceVolumeChartProps> {
  render() {
    const {
      language,
      materialVolumeByProvince,
      maxProvinces = 15,
    } = this.props;

    const t = getDictionary(language);
    const totals = new Map<string, number>();

    materialVolumeByProvince.forEach((item) => {
      totals.set(
        item.provinceName,
        (totals.get(item.provinceName) ?? 0) + item.totalVolumeTon,
      );
    });

    const topProvinces = Array.from(totals.entries())
      .sort(([, first], [, second]) => second - first)
      .slice(0, maxProvinces)
      .map(([provinceName]) => provinceName);
    const chartData = buildStackedBarData(
      materialVolumeByProvince,
      topProvinces,
      (item) => item.provinceName,
      (item) => item.materialDescription,
      (item) => item.totalVolumeTon,
    );

    return (
      <Panel>
        <PanelHeader
          description={t.pages.purchasing.provinceDescription(maxProvinces)}
          title={t.pages.purchasing.provinceTitle}
        />
        <StackedBarChart
          {...chartData}
          labelWidth={170}
          language={language}
          valueSuffix={t.charts.tonSuffix}
        />
      </Panel>
    );
  }
}
