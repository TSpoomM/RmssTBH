import {
  getAnalysisMetric,
  getMetricChartTypes,
} from "@/src/core/domain/analysisMetrics";
import type {
  AnalysisChartType,
  AnalysisMetricId,
} from "@/src/core/models/analysis/analysisMetric.model";
import type { LanguageMode } from "@/src/lib/navigation";

export type ChartMeasure =
  | "volume"
  | "dependency"
  | "drc"
  | "coverage"
  | "testAverage";
export type ChartDimension =
  | "month"
  | "factory"
  | "material"
  | "province"
  | "vendor"
  | "test";

const combinations: Record<
  ChartMeasure,
  Partial<Record<ChartDimension, AnalysisMetricId>>
> = {
  volume: {
    month: "volume-monthly",
    factory: "volume-by-factory",
    material: "volume-by-material",
    province: "volume-by-province",
    vendor: "volume-by-vendor",
  },
  dependency: {
    month: "vendor-dependency-monthly",
    factory: "vendor-dependency",
  },
  drc: {
    month: "drc-monthly",
    factory: "drc-by-factory",
    province: "drc-by-province",
    vendor: "drc-by-vendor",
  },
  coverage: { test: "test-coverage" },
  testAverage: { test: "test-average" },
};

const labels = {
  th: {
    measure: {
      volume: "ปริมาณรับซื้อ",
      dependency: "สัดส่วนพึ่งพาผู้ขายหลัก",
      drc: "%DRC เฉลี่ย",
      coverage: "สัดส่วนที่ตรวจวัด",
      testAverage: "ผลตรวจเฉลี่ย",
    },
    dimension: {
      month: "เดือน",
      factory: "โรงงาน",
      material: "ประเภทยาง",
      province: "จังหวัด",
      vendor: "ผู้ขาย",
      test: "รายการตรวจ",
    },
  },
  en: {
    measure: {
      volume: "Purchase volume",
      dependency: "Top vendor share",
      drc: "Average %DRC",
      coverage: "Test coverage",
      testAverage: "Average test result",
    },
    dimension: {
      month: "Month",
      factory: "Factory",
      material: "Rubber type",
      province: "Province",
      vendor: "Vendor",
      test: "Test",
    },
  },
} as const;

export const chartMeasureOptions = (language: LanguageMode) =>
  (Object.keys(combinations) as ChartMeasure[]).map((id) => ({
    id,
    label: labels[language].measure[id],
  }));

export const chartDimensionOptions = (
  measure: ChartMeasure,
  language: LanguageMode,
) =>
  (Object.keys(combinations[measure]) as ChartDimension[]).map((id) => ({
    id,
    label: labels[language].dimension[id],
  }));

export const getChartMetricId = (
  measure: ChartMeasure,
  dimension: ChartDimension,
) => combinations[measure][dimension];

export const getChartTypes = (
  measure: ChartMeasure,
  dimension: ChartDimension,
): AnalysisChartType[] => {
  const metricId = getChartMetricId(measure, dimension);
  const metric = metricId && getAnalysisMetric(metricId);
  return metric ? getMetricChartTypes(metric) : [];
};

export const getChartAxes = (
  measure: ChartMeasure,
  dimension: ChartDimension,
  chartType: AnalysisChartType,
  language: LanguageMode,
) => {
  const value = labels[language].measure[measure];
  const category = labels[language].dimension[dimension];
  if (chartType === "bar") return { horizontal: value, vertical: category };
  if (chartType === "line" || chartType === "column")
    return { horizontal: category, vertical: value };
  if (chartType === "pie") return { horizontal: category, vertical: value };
  return { horizontal: category, vertical: value };
};
