"use client";

import type { PurchasingSummaryService } from "@/src/core/services/summary/purchasing.service";
import type { VendorSummaryService } from "@/src/core/services/summary/vendor.service";
import type { AreaMaterialVolumeModel } from "@/src/core/models/dashboard/provinceMaterialVolume.model";
import type { RankingMode } from "@/src/lib/dashboardMode";
import type { LanguageMode } from "@/src/lib/navigation";
import type { TopRank } from "@/src/lib/topRank";

import { Component } from "react";

import { ThemedPieChart } from "@/src/components/charts/pieChart";
import { TopByFactory } from "@/src/components/topRank/topByFactory";
import { TopRankModeSwitch } from "@/src/components/topRank/topRankModeSwitch";
import { TopRankingChart } from "@/src/components/topRank/topRankingView";
import { KpiRow, KpiTile } from "@/src/components/layout/kpiTile";
import { Panel, PanelHeader } from "@/src/components/layout/panel";
import { PageHeader } from "@/src/components/layout/pageHeader";
import { getDictionary } from "@/src/i18n/dictionary";
import { encodeAreaPath } from "@/src/lib/areaFilter";
import { buildStackedBarData, type StackedBarData } from "@/src/lib/chartData";
import { decimalFormatter } from "@/src/lib/formatters";

type Props = {
  language: LanguageMode;
  mode: RankingMode;
  params: Record<string, string | string[] | undefined>;
  topLimit: TopRank;
  topVendors: Awaited<ReturnType<VendorSummaryService["getTopVendors"]>>;
  materialVolumeByVendor: Awaited<
    ReturnType<VendorSummaryService["getMaterialVolumeByVendor"]>
  >;
  topVendorsByFactory: Awaited<
    ReturnType<VendorSummaryService["getTopVendorsByFactory"]>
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
};

const percentFormatter = new Intl.NumberFormat("th-TH", {
  maximumFractionDigits: 2,
  minimumFractionDigits: 2,
});
const sumVolume = (items: { totalVolumeTon: number }[]) =>
  items.reduce((sum, item) => sum + item.totalVolumeTon, 0);
const sharePercent = (part: number, total: number) =>
  percentFormatter.format(total > 0 ? (part / total) * 100 : 0);
const pieSlices = (
  top: { name: string; totalVolumeTon: number }[],
  othersVolumeTon: number,
  othersLabel: string,
) => [
  ...top.map((item) => ({ name: item.name, value: item.totalVolumeTon })),
  ...(othersVolumeTon > 0
    ? [
        {
          color: "var(--surface-tertiary)",
          name: othersLabel,
          value: othersVolumeTon,
        },
      ]
    : []),
];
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
      topVendorsByFactory,
      volumeByFactory,
      provinceVolumes,
      materialVolumeByProvince,
      materialVolumeByDistrict,
      materialVolumeBySubdistrict,
    } = this.props;
    const dictionary = getDictionary(language);
    const t = dictionary.pages.topVendors;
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
                decimalFormatter.format(vendorTop[0]?.totalVolumeTon ?? 0),
                decimalFormatter.format(totalVolumeTon),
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
                decimalFormatter.format(vendorTopTotal),
                decimalFormatter.format(totalVolumeTon),
              )}
              label={t.kpiTopVendorShare(topLimit)}
              tone="success"
              unit="%"
              value={sharePercent(vendorTopTotal, totalVolumeTon)}
            />
            <KpiTile
              detail={t.kpiShareHint(
                decimalFormatter.format(provinceTop[0]?.totalVolumeTon ?? 0),
                decimalFormatter.format(totalVolumeTon),
              )}
              hint={provinceTop[0]?.name}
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
                decimalFormatter.format(provinceTopTotal),
                decimalFormatter.format(totalVolumeTon),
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
              province: {
                ...provinceStacked,
                categories: rankLabels(provinceStacked.categories),
              },
              district: buildAreaRanking(
                materialVolumeByDistrict,
                (row) => [row.provinceName, row.districtName],
                topLimit,
              ),
              subdistrict: buildAreaRanking(
                materialVolumeBySubdistrict,
                (row) =>
                  row.subdistrictName
                    ? [row.provinceName, row.districtName, row.subdistrictName]
                    : null,
                topLimit,
              ),
            }}
            language={language}
            mode={mode}
            rank={topLimit}
            searchParams={params}
          />
          <div className="grid min-w-0 grid-cols-1 gap-5 xl:grid-cols-2">
            <Panel>
              <PanelHeader
                description={t.pieVendorDescription(topLimit)}
                title={t.pieVendorTitle(topLimit)}
              />
              <ThemedPieChart
                height={Math.max(440, topLimit * 28)}
                language={language}
                slices={pieSlices(
                  vendorTop,
                  Math.max(0, totalVolumeTon - vendorTopTotal),
                  t.pieVendorOthers,
                )}
                valueSuffix={dictionary.charts.tonSuffix}
              />
            </Panel>
            <Panel>
              <PanelHeader
                description={t.pieProvinceDescription(topLimit)}
                title={t.pieProvinceTitle(topLimit)}
              />
              <ThemedPieChart
                height={Math.max(440, topLimit * 28)}
                language={language}
                slices={pieSlices(
                  provinceTop,
                  Math.max(0, totalVolumeTon - provinceTopTotal),
                  t.pieProvinceOthers,
                )}
                valueSuffix={dictionary.charts.tonSuffix}
              />
            </Panel>
          </div>
          <TopByFactory
            data={topVendorsByFactory.map((item) => ({
              factoryCode: item.factoryCode,
              factoryLabel: item.factoryLabel,
              name: item.vendor,
              rank: item.rank,
              totalVolumeTon: item.totalVolumeTon,
            }))}
            description={t.byFactoryDescription(topLimit)}
            language={language}
            title={t.byFactoryTitle(topLimit)}
          />
        </div>
      </>
    );
  }
}
