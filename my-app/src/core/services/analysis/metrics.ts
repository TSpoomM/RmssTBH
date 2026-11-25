import type { AnalysisMetricModel } from "@/src/core/models/analysis";
import type {
  AnalysisDataset,
  AnalysisWidgetModel,
  AnalysisWidgetSettings,
  AnalysisWidgetView,
} from "@/src/core/models/analysis";
import type {
  DashboardFilter,
  DashboardFilterOptions,
} from "@/src/core/models/filter";
import type { LanguageMode } from "@/src/lib/navigation";

import { DrcSummaryService } from "@/src/core/services/dashboard/drc";
import { PurchasingSummaryService } from "@/src/core/services/dashboard/purchasing";
import { QualityTrendService } from "@/src/core/services/dashboard/qualityTrend";
import { TestingOverviewService } from "@/src/core/services/dashboard/testingOverview";
import { VendorSummaryService } from "@/src/core/services/dashboard/vendors";
import { AreaCoder } from "@/src/core/services/analysis/areaCodes";
import { AreaNamer } from "@/src/core/domain/areas/names";
import { reportOfMetric } from "@/src/core/domain/analysis/metrics";
import { IntakeReportService } from "@/src/core/services/analysis/intakeReport";
import { SourcingReportService } from "@/src/core/services/analysis/sourcingReport";
import {
  getWidgetDataKey,
  mergeWidgetFilter,
  resolveWidgetMetric,
} from "@/src/core/domain/analysis/widgets";
import { AnalysisBuilderService } from "@/src/core/services/analysis/builder";
import {
  buildRanking,
  buildSeries,
  totalOf,
  type RankRow,
  type SeriesRow,
} from "@/src/core/domain/analysis/datasets";
import {
  getThaiRegionForProvince,
  thaiRegionLabel,
  thaiRegionNameForProvince,
} from "@/src/core/domain/areas/regions";

/** Pool size that covers every vendor, for rankings that must see them all. */
const allEntities = 1000;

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

  private areaNames?: ReturnType<PurchasingSummaryService["getAreaNames"]>;

  private getAreaNames() {
    return (this.areaNames ??= this.getPurchasing().getAreaNames());
  }

  // Names areas in the page language.
  private async getAreaNamer() {
    return new AreaNamer(await this.getAreaNames(), this.language);
  }

  // Places areas on the source map, for map widgets. Without the map's
  // shapes the rankings still load, only without places.
  private async getAreaCoder() {
    try {
      return await AreaCoder.create(await this.getAreaNames());
    } catch (error) {
      console.error("analysis area codes failed", error);

      return null;
    }
  }

  getFilterOptions() {
    return this.getPurchasing().getFilterOptions();
  }

  /** The filter choices, or none when they cannot be read. */
  async getFilterOptionsOrNone(): Promise<DashboardFilterOptions | null> {
    try {
      return await this.getFilterOptions();
    } catch (error) {
      console.error("analysis filter options failed", error);

      return null;
    }
  }

  /**
   * The data of every widget on the page, each under the page filter with
   * its own filter laid over it. Widgets needing the same data share one
   * query; a widget whose metric fails shows no data rather than failing
   * the page.
   */
  static async loadWidgets(
    widgets: AnalysisWidgetModel[],
    pageFilter: DashboardFilter,
    language: LanguageMode,
  ): Promise<AnalysisWidgetView[]> {
    const datasets = new Map<string, Promise<AnalysisDataset | null>>();
    // The latest data's date, for charts of the current year or the latest
    // months only.
    const latestDate = widgets.some(
      ({ settings: { filter } }) => filter.currentYear || filter.lastMonths,
    )
      ? new AnalysisMetricService()
          .getFilterOptionsOrNone()
          .then((options) => options?.dateRange.lastDate ?? null)
      : Promise.resolve(null);
    // The parts of one report under one filter share a single load of it.
    const reports = new Map<string, Promise<AnalysisDataset>>();
    const load = async (widget: AnalysisWidgetModel) => {
      const metric = resolveWidgetMetric(widget);

      if (!metric) return null;
      const filter = mergeWidgetFilter(
        pageFilter,
        widget.settings.filter,
        await latestDate,
      );

      try {
        if (widget.query) {
          return await new AnalysisBuilderService(filter, language).load(
            widget.query,
            widget.settings,
          );
        }
        if (metric.kind === "report") {
          const type = reportOfMetric(metric);
          const key = JSON.stringify([type, filter]);

          if (!reports.has(key)) reports.set(key, loadReport(type, filter));

          return await reports.get(key)!;
        }

        return await new AnalysisMetricService(filter, language).load(
          metric,
          widget.settings,
        );
      } catch (error) {
        console.error(`analysis metric "${metric.id}" failed`, error);

        return null;
      }
    };

    return Promise.all(
      widgets.map(async (widget) => {
        const key = getWidgetDataKey(widget);

        if (!datasets.has(key)) datasets.set(key, load(widget));

        return { widget, dataset: await datasets.get(key)! };
      }),
    );
  }

  async load(
    metric: AnalysisMetricModel,
    settings: AnalysisWidgetSettings,
  ): Promise<AnalysisDataset | null> {
    if (metric.kind === "report") {
      return loadReport(reportOfMetric(metric), this.filter);
    }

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
        const codes = new Map<string, string | undefined>();

        (await this.getPurchasing().getProvinceSourceVolumes()).forEach(
          (row) => {
            const name = thaiRegionNameForProvince(
              row.provinceName,
              this.language,
            );

            totals.set(name, (totals.get(name) ?? 0) + row.totalVolumeTon);
            codes.set(name, getThaiRegionForProvince(row.provinceName));
          },
        );

        return [...totals].map(([name, value]) => ({
          name,
          value,
          code: codes.get(name),
        }));
      }

      case "volume-by-province": {
        const [names, coder] = await Promise.all([
          this.getAreaNamer(),
          this.getAreaCoder(),
        ]);

        return (await this.getPurchasing().getProvinceSourceVolumes()).map(
          (row) => ({
            name: names.province(row.provinceName),
            value: row.totalVolumeTon,
            code: coder?.province(row.provinceName),
          }),
        );
      }

      case "volume-by-district": {
        const [names, coder] = await Promise.all([
          this.getAreaNamer(),
          this.getAreaCoder(),
        ]);

        return (
          await this.getPurchasing().getMaterialVolumeByAreaAndFactory(
            "district",
          )
        ).map((row) => ({
          name: names.path(`${row.districtName} / ${row.provinceName}`),
          value: row.totalVolumeTon,
          code: coder?.district(row.provinceName, row.districtName),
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
            code: row.name,
          }),
        );

      case "drc-by-province":
      case "drc-by-district": {
        const area = metric.id === "drc-by-province" ? "province" : "district";
        const [names, coder] = await Promise.all([
          this.getAreaNamer(),
          this.getAreaCoder(),
        ]);

        return (await this.getDrc().getMaterialDrcByArea(area, limit)).map(
          (row) => ({
            name: names.path(row.name),
            value: row.averageDrc,
            weight: row.totalVolumeTon,
            code: coder?.path(row.name),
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

/** A whole Excel report's data, for the parts of it on the page. */
const loadReport = async (
  type: "intake" | "sourcing",
  filter: DashboardFilter,
): Promise<AnalysisDataset> => {
  if (type === "intake") {
    const data = await new IntakeReportService(filter).getIntake();

    return {
      kind: "report",
      report: { type, data },
      summary: data.history.at(-1)?.total ?? null,
      entityCount: data.history.length,
    };
  }
  const data = await new SourcingReportService(filter).getSourcing();

  return {
    kind: "report",
    report: { type, data },
    summary: data.total.tons,
    entityCount: data.vendors.length,
  };
};
