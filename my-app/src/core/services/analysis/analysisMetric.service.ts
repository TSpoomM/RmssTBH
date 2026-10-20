import type { AnalysisMetricModel } from "@/src/core/models/analysis/analysisMetric.model";
import type {
  AnalysisDataset,
  AnalysisRankingDataset,
  AnalysisSeriesDataset,
} from "@/src/core/models/analysis/analysisWidget.model";
import type { DashboardFilter } from "@/src/core/models/dashboard/dashboardFilter.model";
import { DrcSummaryService } from "@/src/core/services/summary/drc.service";
import { PurchasingSummaryService } from "@/src/core/services/summary/purchasing.service";
import { QualitySummaryService } from "@/src/core/services/summary/quality.service";
import { VendorSummaryService } from "@/src/core/services/summary/vendor.service";
import {
  collectMonths,
  formatMonthLabel,
  pivotMonthlySeries,
} from "@/src/lib/chartData";
import type { LanguageMode } from "@/src/lib/navigation";

const maxRankingItems = 12;

type ValueAccessors<T> = {
  getValue: (row: T) => number | null;
  /** Volume weight, for metrics whose values are weighted averages. */
  getWeight?: (row: T) => number;
};

type RankingOptions<T> = ValueAccessors<T> & {
  getName: (row: T) => string;
  limit?: number;
};

type SeriesOptions<T> = ValueAccessors<T> & {
  getKey: (row: T) => string;
  getName: (row: T) => string;
};

const isUsable = (value: number | null): value is number =>
  value !== null && Number.isFinite(value);

const sumOf = <T>(rows: T[], { getValue }: ValueAccessors<T>) =>
  rows.reduce((total, row) => {
    const value = getValue(row);

    return isUsable(value) ? total + value : total;
  }, 0);

// Volume-weighted when a weight is given, so a %DRC average matches the figure
// the dedicated pages show; a plain mean otherwise.
const averageOf = <T>(rows: T[], { getValue, getWeight }: ValueAccessors<T>) => {
  let weightedSum = 0;
  let weightTotal = 0;

  rows.forEach((row) => {
    const value = getValue(row);
    const weight = getWeight ? getWeight(row) : 1;

    if (!isUsable(value) || weight <= 0) {
      return;
    }

    weightedSum += value * weight;
    weightTotal += weight;
  });

  return weightTotal > 0 ? weightedSum / weightTotal : null;
};

const summarize = <T>(
  rows: T[],
  metric: AnalysisMetricModel,
  accessors: ValueAccessors<T>,
) =>
  metric.aggregate === "sum"
    ? sumOf(rows, accessors)
    : averageOf(rows, accessors);

// Rows may repeat a name (e.g. one row per vendor *and* rubber type), so values
// are folded per name before ranking. Volumes add up; averages are weighted.
const buildRanking = <T>(
  rows: T[],
  metric: AnalysisMetricModel,
  { getName, getValue, getWeight, limit = maxRankingItems }: RankingOptions<T>,
): AnalysisRankingDataset => {
  const byName = new Map<string, T[]>();

  rows.forEach((row) => {
    const name = getName(row) || "-";

    byName.set(name, [...(byName.get(name) ?? []), row]);
  });

  const accessors = { getValue, getWeight };
  const items = Array.from(byName, ([name, nameRows]) => ({
    name,
    value:
      (metric.additive
        ? sumOf(nameRows, accessors)
        : averageOf(nameRows, accessors)) ?? 0,
  })).sort((first, second) => second.value - first.value);

  return {
    kind: "ranking",
    items: items.slice(0, limit),
    // Summarised over every entity, not just the ones that fit in the chart.
    summary: summarize(rows, metric, accessors),
    entityCount: byName.size,
  };
};

const buildSeries = <T extends { month: string }>(
  rows: T[],
  metric: AnalysisMetricModel,
  { getKey, getName, getValue, getWeight }: SeriesOptions<T>,
  language: LanguageMode,
): AnalysisSeriesDataset => {
  const months = collectMonths(rows);
  const latestMonth = months.at(-1);
  const summaryRows =
    metric.aggregate === "latest"
      ? rows.filter((row) => row.month === latestMonth)
      : rows;

  return {
    kind: "series",
    categories: months.map((month) => formatMonthLabel(month, language)),
    series: pivotMonthlySeries(rows, months, getKey, getName, getValue).map(
      (entry) => ({ name: entry.name, data: entry.data }),
    ),
    summary: summarize(summaryRows, metric, { getValue, getWeight }),
    entityCount: new Set(rows.map(getKey)).size,
  };
};

// Each metric in the catalog maps to one call on the existing summary services,
// normalised into a dataset the widget renderer can draw with any chart type.
export class AnalysisMetricService {
  private purchasing?: PurchasingSummaryService;
  private vendor?: VendorSummaryService;
  private drc?: DrcSummaryService;
  private quality?: QualitySummaryService;

  constructor(
    private readonly filter: DashboardFilter = {},
    private readonly language: LanguageMode = "th",
  ) {}

  getFilterOptions() {
    return this.getPurchasing().getFilterOptions();
  }

  async load(metric: AnalysisMetricModel): Promise<AnalysisDataset | null> {
    switch (metric.id) {
      case "volume-monthly": {
        const rows = await this.getPurchasing().getMonthlyPurchaseVolume();

        return buildSeries(
          rows,
          metric,
          {
            getKey: (row) => row.factoryCode,
            getName: (row) => row.factoryLabel,
            getValue: (row) => row.totalVolumeTon,
          },
          this.language,
        );
      }

      case "volume-by-factory": {
        const rows = await this.getPurchasing().getPurchaseVolumeByFactory();

        return buildRanking(rows, metric, {
          getName: (row) => row.factoryLabel,
          getValue: (row) => row.totalVolumeTon,
        });
      }

      case "volume-by-material": {
        const rows = await this.getPurchasing().getVolumeByMaterial();

        return buildRanking(rows, metric, {
          getName: (row) => row.materialDescription,
          getValue: (row) => row.totalVolumeTon,
        });
      }

      case "volume-by-province": {
        const rows = await this.getPurchasing().getProvinceSourceVolumes();

        return buildRanking(rows, metric, {
          getName: (row) => row.provinceName,
          getValue: (row) => row.totalVolumeTon,
        });
      }

      case "volume-by-vendor": {
        const rows = await this.getVendor().getTopVendors();

        return buildRanking(rows, metric, {
          getName: (row) => row.vendor,
          getValue: (row) => row.totalVolumeTon,
        });
      }

      case "vendor-dependency": {
        const rows = await this.getVendor().getVendorDependencyRisk();

        return buildRanking(rows, metric, {
          getName: (row) => row.factoryLabel,
          getValue: (row) => row.topVendorShare,
        });
      }

      case "vendor-dependency-monthly": {
        const rows = await this.getVendor().getMonthlyVendorDependency();

        return buildSeries(
          rows,
          metric,
          {
            getKey: (row) => row.factoryCode,
            getName: (row) => row.factoryLabel,
            getValue: (row) => row.topVendorShare,
          },
          this.language,
        );
      }

      case "drc-monthly": {
        const rows = await this.getDrc().getMonthlyDrcByFactory();

        return buildSeries(
          rows,
          metric,
          {
            getKey: (row) => row.factoryCode,
            getName: (row) => row.factoryLabel,
            getValue: (row) => row.averageDrc,
            getWeight: (row) => row.totalVolumeTon,
          },
          this.language,
        );
      }

      case "drc-by-factory": {
        const rows = await this.getDrc().getMaterialDrcByFactory();

        return buildRanking(rows, metric, {
          getName: (row) => row.name,
          getValue: (row) => row.averageDrc,
          getWeight: (row) => row.totalVolumeTon,
        });
      }

      case "drc-by-vendor": {
        const rows = await this.getDrc().getMaterialDrcByVendor();

        return buildRanking(rows, metric, {
          getName: (row) => row.name,
          getValue: (row) => row.averageDrc,
          getWeight: (row) => row.totalVolumeTon,
        });
      }

      case "drc-by-province": {
        const { province } = await this.getQuality().getMaterialQualityRisk();

        return buildRanking(province, metric, {
          getName: (row) => row.provinceName,
          getValue: (row) => row.drc,
          getWeight: (row) => row.totalVolumeTon,
        });
      }

      case "test-coverage": {
        const rows = await this.getQuality().getMaterialQualityOverview();

        return buildRanking(rows, metric, {
          getName: (row) => row.testName,
          getValue: (row) => row.coveragePercent,
        });
      }

      case "test-average": {
        const rows = await this.getQuality().getMaterialQualityOverview();

        return buildRanking(rows, metric, {
          getName: (row) => row.testName,
          getValue: (row) => row.averageValue,
        });
      }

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

  private getQuality() {
    return (this.quality ??= new QualitySummaryService(this.filter));
  }
}
