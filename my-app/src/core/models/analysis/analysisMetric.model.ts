export type AnalysisMetricGroup = "purchasing" | "vendor" | "drc" | "quality";

/** "series" is one value per month per entity; "ranking" is one value per entity. */
export type AnalysisMetricKind = "series" | "ranking";

export type AnalysisChartType =
  | "line"
  | "column"
  | "bar"
  | "pie"
  | "table"
  | "kpi";

export type AnalysisAggregate = "sum" | "avg" | "latest";

export type AnalysisMetricModel = {
  id: string;
  label: string;
  description: string;
  group: AnalysisMetricGroup;
  kind: AnalysisMetricKind;
  /**
   * Whether values may be added up. Volumes may (so they stack and work in a
   * pie); averages and shares may not, so those chart types are not offered.
   */
  additive: boolean;
  aggregate: AnalysisAggregate;
  decimals: number;
  unit: string;
  /** Overrides the chart types derived from `kind`/`additive`; first is default. */
  charts?: AnalysisChartType[];
};

export const analysisMetricGroupLabels: Record<AnalysisMetricGroup, string> = {
  purchasing: "การรับซื้อ",
  vendor: "ผู้ขาย",
  drc: "%DRC",
  quality: "คุณภาพ",
};

export const analysisMetricGroupOrder: AnalysisMetricGroup[] = [
  "purchasing",
  "vendor",
  "drc",
  "quality",
];

export const analysisChartTypeLabels: Record<AnalysisChartType, string> = {
  line: "กราฟเส้น",
  column: "แท่งตั้ง",
  bar: "แท่งนอน",
  pie: "วงกลม",
  table: "ตาราง",
  kpi: "ตัวเลขสรุป",
};

export const analysisAggregateLabels: Record<AnalysisAggregate, string> = {
  sum: "รวมทั้งช่วง",
  avg: "ค่าเฉลี่ย",
  latest: "เดือนล่าสุด",
};

export const analysisMetrics: AnalysisMetricModel[] = [
  {
    id: "volume-monthly",
    label: "ปริมาณรับซื้อรายเดือน",
    description: "ปริมาณรับซื้อแต่ละเดือน แยกตามสาขา",
    group: "purchasing",
    kind: "series",
    additive: true,
    aggregate: "sum",
    decimals: 0,
    unit: "ตัน",
  },
  {
    id: "volume-by-factory",
    label: "ปริมาณรับซื้อรายสาขา",
    description: "ปริมาณรับซื้อรวมของแต่ละสาขา",
    group: "purchasing",
    kind: "ranking",
    additive: true,
    aggregate: "sum",
    decimals: 0,
    unit: "ตัน",
  },
  {
    id: "volume-by-material",
    label: "ปริมาณรับซื้อตามประเภทยาง",
    description: "สัดส่วนปริมาณรับซื้อของแต่ละประเภทยาง",
    group: "purchasing",
    kind: "ranking",
    additive: true,
    aggregate: "sum",
    decimals: 0,
    unit: "ตัน",
  },
  {
    id: "volume-by-province",
    label: "ปริมาณรับซื้อตามจังหวัด",
    description: "แหล่งที่มาวัตถุดิบ เรียงตามปริมาณรับซื้อ",
    group: "purchasing",
    kind: "ranking",
    additive: true,
    aggregate: "sum",
    decimals: 0,
    unit: "ตัน",
  },
  {
    id: "volume-by-vendor",
    label: "ปริมาณรับซื้อตามผู้ขาย",
    description: "ผู้ขาย 10 อันดับแรก เรียงตามปริมาณรับซื้อ",
    group: "vendor",
    kind: "ranking",
    additive: true,
    aggregate: "sum",
    decimals: 0,
    unit: "ตัน",
  },
  {
    id: "vendor-dependency",
    label: "สัดส่วนผู้ขายอันดับ 1 รายสาขา",
    description: "สัดส่วนปริมาณรับซื้อที่มาจากผู้ขายรายใหญ่สุดของแต่ละสาขา",
    group: "vendor",
    kind: "ranking",
    additive: false,
    aggregate: "avg",
    decimals: 1,
    unit: "%",
  },
  {
    id: "vendor-dependency-monthly",
    label: "สัดส่วนผู้ขายอันดับ 1 รายเดือน",
    description: "แนวโน้มการพึ่งพาผู้ขายรายใหญ่สุดของแต่ละสาขา",
    group: "vendor",
    kind: "series",
    additive: false,
    aggregate: "latest",
    decimals: 1,
    unit: "%",
  },
  {
    id: "drc-monthly",
    label: "%DRC รายเดือน",
    description: "%DRC เฉลี่ยถ่วงน้ำหนักตามปริมาณ แยกตามสาขา",
    group: "drc",
    kind: "series",
    additive: false,
    aggregate: "latest",
    decimals: 2,
    unit: "%",
  },
  {
    id: "drc-by-factory",
    label: "%DRC รายสาขา",
    description: "%DRC เฉลี่ยถ่วงน้ำหนักตามปริมาณของแต่ละสาขา",
    group: "drc",
    kind: "ranking",
    additive: false,
    aggregate: "avg",
    decimals: 2,
    unit: "%",
  },
  {
    id: "drc-by-vendor",
    label: "%DRC รายผู้ขาย",
    description: "%DRC เฉลี่ยถ่วงน้ำหนักของผู้ขาย 10 อันดับแรก",
    group: "drc",
    kind: "ranking",
    additive: false,
    aggregate: "avg",
    decimals: 2,
    unit: "%",
  },
  {
    id: "drc-by-province",
    label: "%DRC รายจังหวัด",
    description: "%DRC เฉลี่ยของจังหวัดที่มีปริมาณรับซื้อสูงสุด",
    group: "quality",
    kind: "ranking",
    additive: false,
    aggregate: "avg",
    decimals: 2,
    unit: "%",
  },
  {
    id: "test-coverage",
    label: "ความครอบคลุมการทดสอบ",
    description: "สัดส่วนเอกสารที่มีผลทดสอบ แยกตามรายการทดสอบ",
    group: "quality",
    kind: "ranking",
    additive: false,
    aggregate: "avg",
    decimals: 1,
    unit: "%",
  },
  {
    id: "test-average",
    label: "ค่าเฉลี่ยผลทดสอบ",
    description: "ค่าเฉลี่ยของแต่ละรายการทดสอบ (แต่ละรายการใช้หน่วยต่างกัน)",
    group: "quality",
    kind: "ranking",
    additive: false,
    aggregate: "avg",
    decimals: 2,
    unit: "",
    // Each test uses its own unit, so a table leads and a single summary number
    // across all of them would be meaningless.
    charts: ["table", "bar", "column"],
  },
];

export const getAnalysisMetric = (metricId: string) =>
  analysisMetrics.find((metric) => metric.id === metricId);

export const getMetricChartTypes = (
  metric: AnalysisMetricModel,
): AnalysisChartType[] => {
  if (metric.charts) {
    return metric.charts;
  }

  if (metric.kind === "series") {
    return metric.additive
      ? ["line", "column", "table", "kpi"]
      : ["line", "table", "kpi"];
  }

  return metric.additive
    ? ["bar", "column", "pie", "table", "kpi"]
    : ["bar", "column", "table", "kpi"];
};

export const getDefaultChartType = (metric: AnalysisMetricModel) =>
  getMetricChartTypes(metric)[0];

export const getMetricValueSuffix = (metric: AnalysisMetricModel) => {
  if (!metric.unit) {
    return "";
  }

  return metric.unit === "%" ? "%" : ` ${metric.unit}`;
};

export const formatMetricValue = (
  metric: AnalysisMetricModel,
  value: number | null,
) =>
  value === null
    ? "-"
    : value.toLocaleString("th-TH", {
        maximumFractionDigits: metric.decimals,
        minimumFractionDigits: metric.decimals,
      });
