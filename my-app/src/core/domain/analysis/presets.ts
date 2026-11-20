import type { AnalysisPresetModel } from "@/src/core/models/analysis";
import type { BuildValue } from "@/src/core/domain/analysis/builder";

// Tons as bars on the left; %DRC as a line on the right.
const tons: BuildValue = { measure: "tons", kind: "column", axis: "left" };
const drcLine: BuildValue = { measure: "drc", kind: "line", axis: "right" };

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
    // RM Intake: every year's months side by side (chart and report
    // table), the year totals with their average and median, and the
    // rubber types by year. Each part is an ordinary chart, so it can be
    // changed, and it follows the whole filter.
    id: "report-intake",
    widgets: [
      {
        metricId: "custom",
        query: { values: [tons], by: "monthOfYear", split: "year" },
        chartType: "column",
        span: 4,
        settings: { height: "lg" },
      },
      {
        metricId: "custom",
        query: { values: [tons], by: "year" },
        chartType: "report",
        span: 2,
        settings: { height: "lg", sort: "name" },
      },
      {
        metricId: "custom",
        query: { values: [tons], by: "monthOfYear", split: "year" },
        chartType: "report",
        span: 6,
      },
      {
        metricId: "custom",
        query: { values: [tons], by: "material", split: "year" },
        chartType: "report",
        span: 6,
      },
      {
        // Each week of the latest six months: tons a receiving day, tons
        // and days.
        metricId: "custom",
        query: {
          values: [
            { measure: "tonsPerDay", kind: "column", axis: "left" },
            { measure: "tons", kind: "column", axis: "left" },
            { measure: "days", kind: "line", axis: "right" },
          ],
          by: "week",
        },
        chartType: "report",
        span: 6,
        settings: {
          title: "รายสัปดาห์ (6 เดือนล่าสุด)",
          filter: { lastMonths: 6 },
        },
      },
    ],
  },
  {
    // Sourcing & DRC: volume and %DRC by region (report table and chart),
    // the top 10 suppliers and provinces, the regions' shares and the map.
    id: "report-sourcing",
    widgets: [
      {
        metricId: "custom",
        query: { values: [tons, drcLine], by: "region" },
        chartType: "report",
        span: 2,
        settings: { height: "lg" },
      },
      {
        metricId: "custom",
        query: { values: [tons, drcLine], by: "region" },
        chartType: "combo",
        span: 4,
        settings: { height: "lg", dataLabels: true },
      },
      {
        metricId: "custom",
        query: { values: [tons, drcLine], by: "vendor" },
        chartType: "report",
        span: 3,
        settings: { title: "Top 10 Suppliers" },
      },
      {
        metricId: "custom",
        query: { values: [tons, drcLine], by: "province" },
        chartType: "report",
        span: 3,
        settings: { title: "Top 10 Sourcing" },
      },
      {
        metricId: "custom",
        query: { values: [tons], by: "region" },
        chartType: "pie",
        span: 3,
      },
      {
        metricId: "custom",
        query: { values: [tons], by: "province" },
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
        // The branches' volumes add up to the month's, so they stack.
        chartType: "stacked",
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
