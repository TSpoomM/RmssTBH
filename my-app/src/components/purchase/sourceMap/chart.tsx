"use client";

import type { SourceAreaVolumeModel } from "@/src/core/models/purchasing";
import type { AreaNamer } from "@/src/core/domain/areas/names";
import type { LanguageMode } from "@/src/lib/navigation";
import type { Level } from "./data";

import { Component } from "react";

import { StackedBarChart } from "@/src/components/charts/stackedBar";
import {
  sourceChartRows,
  sourceRegionChartRows,
} from "@/src/core/domain/areas/sources";
import { getDictionary } from "@/src/i18n/dictionary";
import { buildStackedBarData } from "@/src/lib/chartData";

// How many areas the chart shows.
const chartAreas = 15;

type ChartLevel = "region" | "province" | "district" | "subdistrict";

const labelWidths: Record<ChartLevel, number> = {
  region: 200,
  province: 170,
  district: 270,
  subdistrict: 370,
};

type SourceMapChartProps = {
  language: LanguageMode;
  rows: SourceAreaVolumeModel[];
  // The level chosen; the rubber type level charts provinces.
  level: Level;
  names: AreaNamer;
};

/** The largest areas at the level chosen, each split by rubber type. */
export class SourceMapChart extends Component<SourceMapChartProps> {
  render() {
    const { language, names, rows } = this.props;
    const dictionary = getDictionary(language);
    const t = dictionary.pages.purchasing;
    const level: ChartLevel =
      this.props.level === "material" ? "province" : this.props.level;
    const chartRows =
      level === "region"
        ? sourceRegionChartRows(rows, language)
        : sourceChartRows(rows, level).map((row) => ({
            ...row,
            // "Subdistrict — District — Province", in the page language.
            category: names.path(row.category, " — "),
          }));
    const totals = new Map<string, number>();

    chartRows.forEach((row) =>
      totals.set(
        row.category,
        (totals.get(row.category) ?? 0) + row.totalVolumeTon,
      ),
    );
    const topAreas = [...totals]
      .sort(([, first], [, second]) => second - first)
      .slice(0, chartAreas)
      .map(([name]) => name);
    const titles = {
      region: [t.regionTitle, t.regionDescription],
      province: [t.provinceTitle, t.provinceDescription],
      district: [t.districtTitle, t.districtDescription],
      subdistrict: [t.subdistrictTitle, t.subdistrictDescription],
    } as const;
    const [title, description] = titles[level];

    return (
      <div className="min-w-0">
        <h3 className="text-sm font-bold text-foreground">{title}</h3>
        <p className="mb-2 text-xs text-muted">{description(chartAreas)}</p>
        <StackedBarChart
          {...buildStackedBarData(
            chartRows,
            topAreas,
            (row) => row.category,
            (row) => row.materialDescription,
            (row) => row.totalVolumeTon,
          )}
          labelWidth={labelWidths[level]}
          language={language}
          valueSuffix={dictionary.charts.tonSuffix}
        />
      </div>
    );
  }
}
