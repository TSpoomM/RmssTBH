import type { AnalysisMetricModel } from "@/src/core/models/analysis/analysisMetric.model";
import type {
  AnalysisDataset,
  AnalysisPeriod,
  AnalysisRankingDataset,
  AnalysisSeriesDataset,
  AnalysisWidgetSettings,
} from "@/src/core/models/analysis/analysisWidget.model";
import type { DashboardFilter } from "@/src/core/models/dashboard/dashboardFilter.model";
import type { LanguageMode } from "@/src/lib/navigation";

import { DrcSummaryService } from "@/src/core/services/summary/drc.service";
import { PurchasingSummaryService } from "@/src/core/services/summary/purchasing.service";
import { QualityTrendService } from "@/src/core/services/summary/qualityTrend.service";
import { TestingOverviewService } from "@/src/core/services/summary/testingOverview.service";
import { VendorSummaryService } from "@/src/core/services/summary/vendor.service";
import { AreaNamer } from "@/src/lib/areaNames";
import { formatMonthLabel } from "@/src/lib/chartData";
import {
  thaiRegionLabel,
  thaiRegionNameForProvince,
} from "@/src/lib/thaiRegions";

/** Pool size that covers every vendor, for rankings that must see them all. */
const allEntities = 1000;

/** One entity's value, with the volume weighting it when it is an average. */
type RankRow = { name: string; value: number | null; weight?: number };

/** One entity's value for one month. */
type SeriesRow = RankRow & { month: string; key: string };

const isUsable = (value: number | null): value is number =>
  value !== null && Number.isFinite(value);

const sumOf = (rows: RankRow[]) =>
  rows.reduce(
    (total, row) => (isUsable(row.value) ? total + row.value : total),
    0,
  );

// Volume-weighted when rows carry a weight, so a %DRC average matches the
// figure the dedicated pages show; a plain mean otherwise.
const averageOf = (rows: RankRow[]) => {
  let weightedSum = 0;
  let weightTotal = 0;

  rows.forEach(({ value, weight = 1 }) => {
    if (!isUsable(value) || weight <= 0) {
      return;
    }

    weightedSum += value * weight;
    weightTotal += weight;
  });

  return weightTotal > 0 ? weightedSum / weightTotal : null;
};

const foldOf = (metric: AnalysisMetricModel, rows: RankRow[]) =>
  metric.additive ? sumOf(rows) : averageOf(rows);

/** Total weight of the rows, so a folded average can be weighted again. */
const weightOf = (rows: RankRow[]) =>
  rows.some((row) => row.weight !== undefined)
    ? rows.reduce((total, row) => total + (row.weight ?? 0), 0)
    : undefined;

const groupBy = <T>(rows: T[], getKey: (row: T) => string) => {
  const groups = new Map<string, T[]>();

  rows.forEach((row) => {
    const key = getKey(row);

    groups.set(key, [...(groups.get(key) ?? []), row]);
  });

  return groups;
};

const compareNames = (first: string, second: string) =>
  first.localeCompare(second, "th");

// Rows may repeat a name (e.g. one row per vendor *and* rubber type), so values
// are folded per name before ranking. Volumes add up; averages are weighted.
export const buildRanking = (
  rows: RankRow[],
  metric: AnalysisMetricModel,
  { limit, sort }: Pick<AnalysisWidgetSettings, "limit" | "sort">,
): AnalysisRankingDataset => {
  const byName = groupBy(rows, (row) => row.name || "-");
  const items = Array.from(byName, ([name, nameRows]) => ({
    name,
    value: foldOf(metric, nameRows) ?? 0,
  })).sort((first, second) =>
    sort === "name"
      ? compareNames(first.name, second.name)
      : sort === "asc"
        ? first.value - second.value
        : second.value - first.value,
  );

  return {
    kind: "ranking",
    items: items.slice(0, limit),
    // Summarised over every entity, not just the ones that fit in the chart.
    summary: foldOf(metric, rows),
    entityCount: byName.size,
  };
};

const periodOf = (month: string, period: AnalysisPeriod) => {
  const year = month.slice(0, 4);

  if (period === "year") return year;
  if (period === "quarter")
    return `${year}-Q${Math.ceil(Number(month.slice(5, 7)) / 3)}`;

  return month;
};

/** The month or quarter within its year, for comparing years: "03", "Q1". */
const periodWithinYear = (month: string, period: AnalysisPeriod) =>
  period === "quarter"
    ? `Q${Math.ceil(Number(month.slice(5, 7)) / 3)}`
    : month.slice(5, 7);

const formatWithinYearLabel = (bucket: string, language: LanguageMode) =>
  bucket.startsWith("Q")
    ? bucket
    : new Date(2000, Number(bucket) - 1, 1).toLocaleDateString(
        language === "th" ? "th-TH" : "en-GB",
        { month: "short" },
      );

const formatYearLabel = (year: string, language: LanguageMode) =>
  String(Number(year) + (language === "th" ? 543 : 0));

const formatPeriodLabel = (
  bucket: string,
  period: AnalysisPeriod,
  language: LanguageMode,
) => {
  if (period === "month") return formatMonthLabel(bucket, language);

  const year = Number(bucket.slice(0, 4)) + (language === "th" ? 543 : 0);

  return period === "year"
    ? String(year)
    : `Q${bucket.slice(-1)}/${String(year).slice(-2)}`;
};

export const buildSeries = (
  rows: SeriesRow[],
  metric: AnalysisMetricModel,
  {
    limit,
    period,
    split,
    summary,
  }: Pick<AnalysisWidgetSettings, "limit" | "period" | "summary"> &
    Partial<Pick<AnalysisWidgetSettings, "split">>,
  language: LanguageMode,
): AnalysisSeriesDataset => {
  // By year: one line per year, over the months (or quarters) of a year.
  const byYear = split === "year";
  const calendarBucketOf = (row: SeriesRow) => periodOf(row.month, period);
  const bucketOf = byYear
    ? (row: SeriesRow) => periodWithinYear(row.month, period)
    : calendarBucketOf;
  const keyOf = byYear
    ? (row: SeriesRow) => row.month.slice(0, 4)
    : (row: SeriesRow) => row.key;
  const buckets = Array.from(new Set(rows.map(bucketOf))).sort();
  const byKey = groupBy(rows, keyOf);
  // The largest series first (years: the latest ones, oldest first), then cut
  // to the limit; the headline number below still covers every series.
  const keys = byYear
    ? Array.from(byKey.keys())
        .sort()
        .slice(-limit)
        .map((key) => ({ key }))
    : Array.from(byKey.keys())
        .map((key) => ({ key, size: foldOf(metric, byKey.get(key)!) ?? 0 }))
        .sort((first, second) => second.size - first.size)
        .slice(0, limit);
  const series = keys.map(({ key }) => {
    const keyRows = byKey.get(key)!;
    const byBucket = groupBy(keyRows, bucketOf);

    return {
      name: byYear ? formatYearLabel(key, language) : keyRows[0].name,
      data: buckets.map((bucket) => {
        const bucketRows = byBucket.get(bucket);

        return bucketRows ? foldOf(metric, bucketRows) : null;
      }),
    };
  });
  // The headline number counts calendar periods, whichever way the lines go.
  const calendarBuckets = Array.from(
    new Set(rows.map(calendarBucketOf)),
  ).sort();
  const latestRows = rows.filter(
    (row) => calendarBucketOf(row) === calendarBuckets.at(-1),
  );
  const headline =
    summary === "total"
      ? sumOf(rows)
      : summary === "latest"
        ? foldOf(metric, latestRows)
        : metric.additive
          ? calendarBuckets.length
            ? sumOf(rows) / calendarBuckets.length
            : null
          : averageOf(rows);

  return {
    kind: "series",
    categories: buckets.map((bucket) =>
      byYear
        ? formatWithinYearLabel(bucket, language)
        : formatPeriodLabel(bucket, period, language),
    ),
    series,
    summary: headline,
    entityCount: byKey.size,
  };
};

/** Collapses every series into one, per month, for the "total" split. */
const totalOf = (
  rows: SeriesRow[],
  metric: AnalysisMetricModel,
  name: string,
): SeriesRow[] =>
  Array.from(
    groupBy(rows, (row) => row.month),
    ([month, monthRows]) => ({
      month,
      key: "total",
      name,
      value: foldOf(metric, monthRows),
      weight: weightOf(monthRows),
    }),
  );

// Each metric in the catalog maps to calls on the existing summary services,
// normalised into a dataset the widget renderer can draw with any chart type.
export class AnalysisMetricService {
  private purchasing?: PurchasingSummaryService;
  private vendor?: VendorSummaryService;
  private drc?: DrcSummaryService;
  private qualityTrend?: QualityTrendService;
  private testing?: TestingOverviewService;

  constructor(
    private readonly filter: DashboardFilter = {},
    private readonly language: LanguageMode = "th",
  ) {}

  // Names areas in the page language.
  private async getAreaNamer() {
    return new AreaNamer(
      await this.getPurchasing().getAreaNames(),
      this.language,
    );
  }

  getFilterOptions() {
    return this.getPurchasing().getFilterOptions();
  }

  async load(
    metric: AnalysisMetricModel,
    settings: AnalysisWidgetSettings,
  ): Promise<AnalysisDataset | null> {
    if (metric.kind === "series") {
      const rows = await this.loadSeriesRows(metric, settings);

      return rows ? buildSeries(rows, metric, settings, this.language) : null;
    }

    const rows = await this.loadRankRows(metric, settings);

    return rows ? buildRanking(rows, metric, settings) : null;
  }

  private async loadSeriesRows(
    metric: AnalysisMetricModel,
    { split }: AnalysisWidgetSettings,
  ): Promise<SeriesRow[] | null> {
    const totalName = this.language === "th" ? "รวมทั้งหมด" : "Total";
    // By year, every factory adds up to one value a month first.
    const withTotal = (rows: SeriesRow[]) =>
      split === "total" || split === "year"
        ? totalOf(rows, metric, totalName)
        : rows;

    switch (metric.id) {
      case "volume-monthly":
        if (split === "material") {
          const rows =
            await this.getPurchasing().getMonthlyPurchaseVolumeByMaterial();

          return rows.map((row) => ({
            month: row.month,
            key: row.materialDescription,
            name: row.materialDescription,
            value: row.totalVolumeTon,
          }));
        }

        return withTotal(
          (await this.getPurchasing().getMonthlyPurchaseVolume()).map(
            (row) => ({
              month: row.month,
              key: row.factoryCode,
              name: row.factoryLabel,
              value: row.totalVolumeTon,
            }),
          ),
        );

      case "drc-monthly":
        if (split === "material") {
          const rows = await this.getDrc().getMonthlyDrcByMaterial();

          return rows.map((row) => ({
            month: row.month,
            key: row.materialDescription,
            name: row.materialDescription,
            value: row.averageDrc,
            weight: row.totalVolumeTon,
          }));
        }

        return withTotal(
          (await this.getDrc().getMonthlyDrcByFactory()).map((row) => ({
            month: row.month,
            key: row.factoryCode,
            name: row.factoryLabel,
            value: row.averageDrc,
            weight: row.totalVolumeTon,
          })),
        );

      case "vendor-dependency-monthly":
        return (await this.getVendor().getMonthlyVendorDependency()).map(
          (row) => ({
            month: row.month,
            key: row.factoryCode,
            name: row.factoryLabel,
            value: row.topVendorShare,
          }),
        );

      case "test-coverage-monthly":
        return (await this.getQualityTrend().getMonthlyMaterialQuality()).map(
          (row) => ({
            month: row.month,
            key: row.testName,
            name: row.testName,
            value: row.coveragePercent,
          }),
        );

      default:
        return null;
    }
  }

  private async loadRankRows(
    metric: AnalysisMetricModel,
    { limit }: AnalysisWidgetSettings,
  ): Promise<RankRow[] | null> {
    // Vendor and area rankings of averages consider the top-volume entities
    // only (as the dedicated pages do), so a tiny vendor cannot top a %DRC
    // ranking. Volume rankings see every entity, so their total is complete.
    switch (metric.id) {
      case "volume-by-factory":
        return (await this.getPurchasing().getPurchaseVolumeByFactory()).map(
          (row) => ({
            name: row.factoryLabel,
            value: row.totalVolumeTon,
          }),
        );

      case "volume-by-material":
        return (await this.getPurchasing().getVolumeByMaterial()).map(
          (row) => ({
            name: row.materialDescription,
            value: row.totalVolumeTon,
          }),
        );

      // Each region is the sum of its provinces.
      case "volume-by-region": {
        const totals = new Map<string, number>();

        (await this.getPurchasing().getProvinceSourceVolumes()).forEach(
          (row) => {
            const name = thaiRegionNameForProvince(
              row.provinceName,
              this.language,
            );

            totals.set(name, (totals.get(name) ?? 0) + row.totalVolumeTon);
          },
        );

        return [...totals].map(([name, value]) => ({ name, value }));
      }

      case "volume-by-province": {
        const names = await this.getAreaNamer();

        return (await this.getPurchasing().getProvinceSourceVolumes()).map(
          (row) => ({
            name: names.province(row.provinceName),
            value: row.totalVolumeTon,
          }),
        );
      }

      case "volume-by-district": {
        const names = await this.getAreaNamer();

        return (
          await this.getPurchasing().getMaterialVolumeByAreaAndFactory(
            "district",
          )
        ).map((row) => ({
          name: names.path(`${row.districtName} / ${row.provinceName}`),
          value: row.totalVolumeTon,
        }));
      }

      case "volume-by-vendor":
        return (await this.getVendor().getTopVendors(allEntities)).map(
          (row) => ({
            name: row.vendor,
            value: row.totalVolumeTon,
          }),
        );

      case "drc-by-factory":
        return (await this.getDrc().getMaterialDrcByFactory()).map((row) => ({
          name: row.name,
          value: row.averageDrc,
          weight: row.totalVolumeTon,
        }));

      case "drc-by-material":
        return (await this.getDrc().getMaterialDrcByFactory()).map((row) => ({
          name: row.materialDescription,
          value: row.averageDrc,
          weight: row.totalVolumeTon,
        }));

      case "drc-by-region":
        return (await this.getDrc().getMaterialDrcByArea("region", limit)).map(
          (row) => ({
            name: thaiRegionLabel(row.name, this.language),
            value: row.averageDrc,
            weight: row.totalVolumeTon,
          }),
        );

      case "drc-by-province":
      case "drc-by-district": {
        const area = metric.id === "drc-by-province" ? "province" : "district";
        const names = await this.getAreaNamer();

        return (await this.getDrc().getMaterialDrcByArea(area, limit)).map(
          (row) => ({
            name: names.path(row.name),
            value: row.averageDrc,
            weight: row.totalVolumeTon,
          }),
        );
      }

      case "drc-by-vendor":
        return (await this.getDrc().getMaterialDrcByVendor(limit)).map(
          (row) => ({
            name: row.name,
            value: row.averageDrc,
            weight: row.totalVolumeTon,
          }),
        );

      case "vendor-dependency":
        return (await this.getVendor().getVendorDependencyRisk()).map(
          (row) => ({
            name: row.factoryLabel,
            value: row.topVendorShare,
          }),
        );

      case "test-coverage":
        return (await this.getTesting().getMaterialQualityOverview()).map(
          (row) => ({
            name: row.testName,
            value: row.coveragePercent,
          }),
        );

      case "test-coverage-by-factory":
        return (
          await this.getTesting().getMaterialTestingOverviewByFactory()
        ).map((row) => ({
          name: row.factoryLabel,
          value:
            row.totalCount > 0
              ? (row.testedDocumentCount / row.totalCount) * 100
              : null,
          weight: row.totalCount,
        }));

      case "test-coverage-by-vendor":
        return (
          await this.getTesting().getMaterialTestingOverviewByVendor(limit)
        ).map((row) => ({
          name: row.vendorName,
          value:
            row.totalCount > 0
              ? (row.testedDocumentCount / row.totalCount) * 100
              : null,
          weight: row.totalCount,
        }));

      case "test-average":
        return (await this.getTesting().getMaterialQualityOverview()).map(
          (row) => ({
            name: row.testName,
            value: row.averageValue,
          }),
        );

      default:
        return null;
    }
  }

  private getPurchasing() {
    return (this.purchasing ??= new PurchasingSummaryService(this.filter));
  }

  private getVendor() {
    return (this.vendor ??= new VendorSummaryService(this.filter));
  }

  private getDrc() {
    return (this.drc ??= new DrcSummaryService(this.filter));
  }

  private getQualityTrend() {
    return (this.qualityTrend ??= new QualityTrendService(this.filter));
  }

  private getTesting() {
    return (this.testing ??= new TestingOverviewService(this.filter));
  }
}
