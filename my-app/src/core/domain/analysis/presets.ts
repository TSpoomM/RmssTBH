import type { AnalysisPresetModel } from "@/src/core/models/analysis";

/** Starting points, offered on an empty workspace and from the workspace bar. */
export const analysisPresets: AnalysisPresetModel[] = [
  {
    id: "purchasing-overview",
    widgets: [
      { metricId: "volume-monthly", chartType: "line", span: 6 },
      { metricId: "volume-by-factory", chartType: "bar", span: 3 },
      { metricId: "volume-by-material", chartType: "pie", span: 3 },
    ],
  },
  {
    // Is this month more or less than the same month last year?
    id: "year-compare",
    widgets: [
      {
        metricId: "volume-monthly",
        chartType: "line",
        span: 6,
        settings: { split: "year" },
      },
      {
        metricId: "volume-monthly",
        chartType: "column",
        span: 3,
        settings: { split: "year", period: "quarter" },
      },
      {
        metricId: "drc-monthly",
        chartType: "line",
        span: 3,
        settings: { split: "year" },
      },
    ],
  },
  {
    id: "quality-overview",
    widgets: [
      { metricId: "drc-monthly", chartType: "line", span: 6 },
      { metricId: "drc-by-factory", chartType: "bar", span: 3 },
      { metricId: "test-coverage", chartType: "bar", span: 3 },
    ],
  },
  {
    id: "vendor-overview",
    widgets: [
      { metricId: "volume-by-vendor", chartType: "bar", span: 3 },
      {
        metricId: "vendor-dependency",
        chartType: "bar",
        span: 3,
        settings: { target: 50 },
      },
      {
        metricId: "vendor-dependency-monthly",
        chartType: "line",
        span: 6,
        settings: { target: 50 },
      },
    ],
  },
  {
    id: "area-overview",
    widgets: [
      { metricId: "volume-by-region", chartType: "bar", span: 3 },
      {
        metricId: "drc-by-region",
        chartType: "bar",
        span: 3,
        settings: { averageLine: true },
      },
      { metricId: "volume-by-province", chartType: "bar", span: 3 },
      {
        metricId: "drc-by-province",
        chartType: "bar",
        span: 3,
        settings: { averageLine: true },
      },
      { metricId: "volume-by-district", chartType: "bar", span: 3 },
      {
        metricId: "drc-by-district",
        chartType: "bar",
        span: 3,
        settings: { averageLine: true },
      },
    ],
  },
];

/**
 * The Excel reports of the reports page as views of this page: offered
 * among the saved views as standard templates (opening one replaces the
 * charts on the page), and downloaded in the same style from "Download
 * Excel".
 */
export const analysisReportTemplates: AnalysisPresetModel[] = [
  // The reports page's Excel reports, as charts on the page; each downloads
  // in the same style from "Download Excel". Charts are built in the chart
  // builder wherever they can be, so each can be changed like any other;
  // only the reports' own tables (weeks, history, rubber types, totals by
  // region) are fixed report parts.
  {
    // RM Intake: every year's months side by side, the weeks of this year,
    // the history with its average and median, and this year by type.
    id: "report-intake",
    widgets: [
      {
        metricId: "custom",
        query: {
          values: [{ measure: "tons", kind: "column", axis: "left" }],
          by: "monthOfYear",
          split: "year",
        },
        chartType: "column",
        span: 4,
        settings: { height: "lg" },
      },
      {
        metricId: "report-intake-weeks",
        chartType: "report",
        span: 2,
        settings: { height: "lg" },
      },
      { metricId: "report-intake-history", chartType: "report", span: 6 },
      { metricId: "report-intake-types", chartType: "report", span: 6 },
    ],
  },
  {
    // Sourcing & DRC: the totals and regions, the regions' volume with their
    // %DRC, the top 10 suppliers and provinces, shares and the map.
    id: "report-sourcing",
    widgets: [
      {
        metricId: "report-sourcing-summary",
        chartType: "report",
        span: 2,
        settings: { height: "lg" },
      },
      {
        metricId: "custom",
        query: {
          values: [
            { measure: "tons", kind: "column", axis: "left" },
            { measure: "drc", kind: "line", axis: "right" },
          ],
          by: "region",
        },
        chartType: "combo",
        span: 4,
        settings: { height: "lg", dataLabels: true },
      },
      {
        metricId: "custom",
        query: {
          values: [
            { measure: "tons", kind: "column", axis: "left" },
            { measure: "drc", kind: "line", axis: "right" },
          ],
          by: "vendor",
        },
        chartType: "table",
        span: 3,
        settings: { title: "Top 10 Suppliers" },
      },
      {
        metricId: "custom",
        query: {
          values: [
            { measure: "tons", kind: "column", axis: "left" },
            { measure: "drc", kind: "line", axis: "right" },
          ],
          by: "province",
        },
        chartType: "table",
        span: 3,
        settings: { title: "Top 10 Sourcing" },
      },
      {
        metricId: "custom",
        query: {
          values: [{ measure: "tons", kind: "column", axis: "left" }],
          by: "region",
        },
        chartType: "pie",
        span: 3,
      },
      {
        metricId: "custom",
        query: {
          values: [{ measure: "tons", kind: "column", axis: "left" }],
          by: "province",
        },
        chartType: "map",
        span: 3,
        settings: { limit: 50 },
      },
    ],
  },
  {
    // Branch volume by month, as a chart and as the table of the report.
    id: "report-branches",
    widgets: [
      {
        metricId: "custom",
        query: {
          values: [{ measure: "tons", kind: "column", axis: "left" }],
          by: "month",
          split: "factory",
        },
        chartType: "column",
        span: 6,
      },
      {
        metricId: "custom",
        query: {
          values: [{ measure: "tons", kind: "column", axis: "left" }],
          by: "month",
          split: "factory",
        },
        chartType: "table",
        span: 4,
      },
      {
        metricId: "custom",
        query: {
          values: [{ measure: "tons", kind: "column", axis: "left" }],
          by: "factory",
        },
        chartType: "pie",
        span: 2,
      },
    ],
  },
  {
    // %DRC by month, by branch and by region.
    id: "report-drc",
    widgets: [
      {
        metricId: "custom",
        query: {
          values: [{ measure: "drc", kind: "column", axis: "left" }],
          by: "month",
          split: "factory",
        },
        chartType: "line",
        span: 6,
      },
      {
        metricId: "custom",
        query: {
          values: [{ measure: "drc", kind: "column", axis: "left" }],
          by: "month",
          split: "region",
        },
        chartType: "table",
        span: 6,
      },
      {
        metricId: "custom",
        query: {
          values: [
            { measure: "drc", kind: "column", axis: "left" },
            { measure: "tons", kind: "line", axis: "right" },
          ],
          by: "factory",
        },
        chartType: "combo",
        span: 3,
      },
      {
        metricId: "custom",
        query: {
          values: [{ measure: "drc", kind: "column", axis: "left" }],
          by: "region",
        },
        chartType: "map",
        span: 3,
      },
    ],
  },
  {
    // Lab quality: test averages and coverage, by branch and by supplier.
    id: "report-quality",
    widgets: [
      { metricId: "test-average", chartType: "table", span: 3 },
      { metricId: "test-coverage", chartType: "bar", span: 3 },
      { metricId: "test-coverage-by-factory", chartType: "bar", span: 3 },
      { metricId: "drc-by-vendor", chartType: "bar", span: 3 },
    ],
  },
];
