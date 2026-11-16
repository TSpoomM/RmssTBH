"use client";

import type { PurchasingSummaryService } from "@/src/core/services/summary/purchasing.service";
import type { VendorSummaryService } from "@/src/core/services/summary/vendor.service";
import type {
  ShareBreakdownModel,
  ShareDrilldownModel,
} from "@/src/core/models/dashboard/shareDrilldown.model";
import type { AreaMaterialVolumeModel } from "@/src/core/models/dashboard/provinceMaterialVolume.model";
import type { RankingMode } from "@/src/lib/dashboardMode";
import type { LanguageMode } from "@/src/lib/navigation";
import type { TopRank } from "@/src/lib/topRank";

import { Component } from "react";

import { TopRankModeSwitch } from "@/src/components/topRank/topRankModeSwitch";
import { TopRankingChart } from "@/src/components/topRank/topRankingView";
import { TopShareDrilldown } from "@/src/components/topRank/topShareDrilldown";
import { KpiRow, KpiTile } from "@/src/components/layout/kpiTile";
import { PageHeader } from "@/src/components/layout/pageHeader";
import { getDictionary } from "@/src/i18n/dictionary";
import { encodeAreaPath } from "@/src/lib/areaFilter";
import { AreaNamer, type AreaNameTable } from "@/src/lib/areaNames";
import { buildStackedBarData, type StackedBarData } from "@/src/lib/chartData";
import { integerFormatter } from "@/src/lib/formatters";
import { thaiRegionNameForProvince } from "@/src/lib/thaiRegions";

type Props = {
  // Thai area names, shown on Thai pages; see `AreaNamer`.
  areaNames: AreaNameTable;
  language: LanguageMode;
  mode: RankingMode;
  params: Record<string, string | string[] | undefined>;
  topLimit: TopRank;
  topVendors: Awaited<ReturnType<VendorSummaryService["getTopVendors"]>>;
  materialVolumeByVendor: Awaited<
    ReturnType<VendorSummaryService["getMaterialVolumeByVendor"]>
  >;
  volumeByFactory: Awaited<
    ReturnType<PurchasingSummaryService["getPurchaseVolumeByFactory"]>
  >;
  provinceVolumes: Awaited<
    ReturnType<PurchasingSummaryService["getProvinceSourceVolumes"]>
  >;
  materialVolumeByProvince: Awaited<
    ReturnType<
      PurchasingSummaryService["getMaterialVolumeByProvinceAndFactory"]
    >
  >;
  materialVolumeByDistrict: Awaited<
    ReturnType<PurchasingSummaryService["getMaterialVolumeByAreaAndFactory"]>
  >;
  materialVolumeBySubdistrict: Awaited<
    ReturnType<PurchasingSummaryService["getMaterialVolumeByAreaAndFactory"]>
  >;
  vendorDrilldown: ShareDrilldownModel;
  provinceDrilldown: ShareDrilldownModel;
  factoryDrilldown: ShareDrilldownModel;
  materialDrilldown: ShareDrilldownModel;
  materialVolumes: ShareBreakdownModel[];
};

const percentFormatter = new Intl.NumberFormat("th-TH", {
  maximumFractionDigits: 2,
  minimumFractionDigits: 2,
});
const sumVolume = (items: { totalVolumeTon: number }[]) =>
  items.reduce((sum, item) => sum + item.totalVolumeTon, 0);
const sharePercent = (part: number, total: number) =>
  percentFormatter.format(total > 0 ? (part / total) * 100 : 0);
const rankLabels = (categories: string[]) =>
  categories.map((name, index) => `${index + 1}. ${name}`);

const buildAreaRanking = (
  rows: AreaMaterialVolumeModel[],
  getPath: (row: AreaMaterialVolumeModel) => string[] | null,
  limit: number,
): StackedBarData => {
  const areas = rows.flatMap((row) => {
    const path = getPath(row);

    return path
      ? [
          {
            ...row,
            key: encodeAreaPath(path),
            label: [...path].reverse().join(" — "),
          },
        ]
      : [];
  });
  const totals = new Map<string, { label: string; volume: number }>();

  areas.forEach((row) => {
    const current = totals.get(row.key);

    totals.set(row.key, {
      label: row.label,
      volume: (current?.volume ?? 0) + row.totalVolumeTon,
    });
  });
  const top = [...totals]
    .sort((first, second) => second[1].volume - first[1].volume)
    .slice(0, limit);
  const stacked = buildStackedBarData(
    areas,
    top.map(([key]) => key),
    (row) => row.key,
    (row) => row.materialDescription,
    (row) => row.totalVolumeTon,
  );

  return {
    ...stacked,
    categories: rankLabels(top.map(([, area]) => area.label)),
  };
};

export class TopVendorsPageView extends Component<Props> {
  render() {
    const {
      language,
      mode,
      params,
      topLimit,
      topVendors,
      materialVolumeByVendor,
      factoryDrilldown,
      materialDrilldown,
      materialVolumes,
      volumeByFactory,
      provinceVolumes,
      materialVolumeByProvince,
      materialVolumeByDistrict,
      materialVolumeBySubdistrict,
      vendorDrilldown,
      provinceDrilldown,
    } = this.props;
    const dictionary = getDictionary(language);
    const t = dictionary.pages.topVendors;
    const names = new AreaNamer(this.props.areaNames, language);
    // Provinces a breakdown lists, named in the page language.
    const nameProvinces = (drilldown: ShareDrilldownModel) => ({
      ...drilldown,
      province: drilldown.province?.map((row) => ({
        ...row,
        name: names.province(row.name),
      })),
    });
    const totalVolumeTon = sumVolume(volumeByFactory);
    const vendorTop = topVendors.map((item) => ({
      name: item.vendor,
      totalVolumeTon: item.totalVolumeTon,
    }));
    const vendorStacked = buildStackedBarData(
      materialVolumeByVendor,
      topVendors.map((item) => item.vendorKey),
      (item) => item.vendorKey,
      (item) => item.materialDescription,
      (item) => item.totalVolumeTon,
    );
    const provinceTotals = new Map<string, number>();

    provinceVolumes.forEach((item) => {
      provinceTotals.set(
        item.provinceName,
        (provinceTotals.get(item.provinceName) ?? 0) + item.totalVolumeTon,
      );
    });
    const provinceTop = Array.from(provinceTotals, ([name, total]) => ({
      name,
      totalVolumeTon: total,
    }))
      .sort((first, second) => second.totalVolumeTon - first.totalVolumeTon)
      .slice(0, topLimit);
    const provinceStacked = buildStackedBarData(
      materialVolumeByProvince,
      provinceTop.map((item) => item.name),
      (item) => item.provinceName,
      (item) => item.materialDescription,
      (item) => item.totalVolumeTon,
    );
    const vendorTopTotal = sumVolume(vendorTop);
    const provinceTopTotal = sumVolume(provinceTop);

    return (
      <>
        <PageHeader language={language} pageKey="topVendors" />
        <div className="flex min-w-0 flex-col gap-5">
          <div className="sticky top-14 z-30 flex justify-center bg-background/95 py-2 backdrop-blur-sm lg:top-0">
            <TopRankModeSwitch
              language={language}
              rank={topLimit}
              searchParams={params}
            />
          </div>
          <KpiRow>
            <KpiTile
              detail={t.kpiShareHint(
                integerFormatter.format(vendorTop[0]?.totalVolumeTon ?? 0),
                integerFormatter.format(totalVolumeTon),
              )}
              hint={vendorTop[0]?.name}
              label={t.kpiTopVendor}
              unit="%"
              value={sharePercent(
                vendorTop[0]?.totalVolumeTon ?? 0,
                totalVolumeTon,
              )}
            />
            <KpiTile
              detail={t.kpiShareHint(
                integerFormatter.format(vendorTopTotal),
                integerFormatter.format(totalVolumeTon),
              )}
              label={t.kpiTopVendorShare(topLimit)}
              tone="success"
              unit="%"
              value={sharePercent(vendorTopTotal, totalVolumeTon)}
            />
            <KpiTile
              detail={t.kpiShareHint(
                integerFormatter.format(provinceTop[0]?.totalVolumeTon ?? 0),
                integerFormatter.format(totalVolumeTon),
              )}
              hint={names.province(provinceTop[0]?.name)}
              label={t.kpiTopProvince}
              tone="warning"
              unit="%"
              value={sharePercent(
                provinceTop[0]?.totalVolumeTon ?? 0,
                totalVolumeTon,
              )}
            />
            <KpiTile
              detail={t.kpiShareHint(
                integerFormatter.format(provinceTopTotal),
                integerFormatter.format(totalVolumeTon),
              )}
              label={t.kpiTopProvinceShare(topLimit)}
              tone="danger"
              unit="%"
              value={sharePercent(provinceTopTotal, totalVolumeTon)}
            />
          </KpiRow>
          <TopRankingChart
            charts={{
              vendor: {
                ...vendorStacked,
                categories: rankLabels(topVendors.map((item) => item.vendor)),
              },
              region: buildAreaRanking(
                materialVolumeByProvince.map((row) => ({
                  ...row,
                  districtName: "",
                })),
                (row) => [
                  thaiRegionNameForProvince(row.provinceName, language),
                ],
                topLimit,
              ),
              province: {
                ...provinceStacked,
                categories: rankLabels(
                  provinceStacked.categories.map((name) =>
                    names.province(name),
                  ),
                ),
              },
              district: buildAreaRanking(
                materialVolumeByDistrict,
                (row) => [
                  names.province(row.provinceName),
                  names.district(row.provinceName, row.districtName),
                ],
                topLimit,
              ),
              subdistrict: buildAreaRanking(
                materialVolumeBySubdistrict,
                (row) =>
                  row.subdistrictName
                    ? [
                        names.province(row.provinceName),
                        names.district(row.provinceName, row.districtName),
                        names.subdistrict(
                          row.provinceName,
                          row.districtName,
                          row.subdistrictName,
                        ),
                      ]
                    : null,
                topLimit,
              ),
            }}
            language={language}
            mode={mode}
            rank={topLimit}
            searchParams={params}
          />
          <TopShareDrilldown
            factories={volumeByFactory.map((item) => ({
              key: item.factoryCode,
              name: item.factoryLabel,
              totalVolumeTon: item.totalVolumeTon,
            }))}
            factoryDrilldown={nameProvinces(factoryDrilldown)}
            language={language}
            materialDrilldown={nameProvinces(materialDrilldown)}
            materials={materialVolumes.map((item) => ({
              key: item.ownerKey,
              name: item.name,
              totalVolumeTon: item.totalVolumeTon,
            }))}
            provinceDrilldown={provinceDrilldown}
            provinces={provinceTop.map((item) => ({
              key: item.name,
              name: names.province(item.name),
              totalVolumeTon: item.totalVolumeTon,
            }))}
            topLimit={topLimit}
            totalVolumeTon={totalVolumeTon}
            vendorDrilldown={nameProvinces(vendorDrilldown)}
            vendors={topVendors.map((item) => ({
              key: item.vendorKey,
              name: item.vendor,
              totalVolumeTon: item.totalVolumeTon,
            }))}
          />
        </div>
      </>
    );
  }
}
