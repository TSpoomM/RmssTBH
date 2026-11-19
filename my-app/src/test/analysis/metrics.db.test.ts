import type { RowDataPacket } from "mysql2";
import type { Pool } from "mysql2/promise";
import type { AnalysisMetricModel } from "@/src/core/models/analysis";
import type {
  AnalysisDataset,
  AnalysisWidgetSettings,
} from "@/src/core/models/analysis";
import type { AnalysisMetricService as AnalysisMetricServiceType } from "../../core/services/analysis/metrics";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { analysisMetrics } from "@/src/core/domain/analysis/metrics";
import { defaultWidgetSettings } from "@/src/core/domain/analysis/widgets";

// Backs the "analysis" page: every metric a widget can show, built from the
// same services as the dedicated pages. These check each one loads, and that
// a widget's headline number (over every entity, not just those drawn)
// matches the purchase lines, recomputed here without the services. Needs a
// real database; skipped where DB_HOST isn't set (see vitest.config.ts).
const hasDb = Boolean(process.env.DB_HOST);

// Purchase lines, without a closed pond's merged batch (Batch 193…), which
// moves rubber already counted.
const purchaseLines = `FROM tb_materials
  WHERE COALESCE(NULLIF(TRIM(\`Batch\`), ''), '') NOT LIKE '193%'`;
const tons = "SUM(`Qty in Un. of Entry`) / 1000";
const factory = "NULLIF(TRIM(RIGHT(`Name 1`, 2)), '')";
// The lines %DRC counts: not cancelled (the stored flag, checked by the %DRC
// page's tests), with a line %DRC (quantity over gross weight) of 1–100.
const lineDrc = "`Qty in Un. of Entry` * 100 / NULLIF(`Gross weight`, 0)";
const drcLines = `${purchaseLines}
  AND \`drc_cancelled\` = 0 AND ${lineDrc} BETWEEN 1 AND 100`;
const weightedDrc = `SUM(${lineDrc} * \`Qty in Un. of Entry\`) / SUM(\`Qty in Un. of Entry\`)`;

type ValueRow = RowDataPacket & { value: number | string | null };

const metric = (id: string) =>
  analysisMetrics.find((item) => item.id === id) as AnalysisMetricModel;

const expectClose = (
  actual: number | null,
  expected: number,
  tolerance: number,
  label: string,
) =>
  expect(
    Math.abs((actual ?? Number.NaN) - expected),
    `${label}: ${actual} vs ${expected}`,
  ).toBeLessThan(tolerance);

describe.skipIf(!hasDb)("AnalysisMetricService — analysis page numbers", () => {
  let service: AnalysisMetricServiceType;
  let Builder: typeof import("../../core/services/analysis/builder").AnalysisBuilderService;
  let dbPool: Pool;

  const value = async (sql: string, params: unknown[] = []) => {
    const [[row]] = await dbPool.query<ValueRow[]>(sql, params);

    return Number(row?.value ?? 0);
  };

  const load = (
    id: string,
    settings: Partial<AnalysisWidgetSettings> = {},
  ): Promise<AnalysisDataset | null> => {
    const chosen = metric(id);

    return service.load(chosen, {
      ...defaultWidgetSettings(chosen),
      ...settings,
    });
  };

  beforeAll(async () => {
    const [{ AnalysisMetricService }, dbModule, builderModule] =
      await Promise.all([
        import("../../core/services/analysis/metrics"),
        import("@/src/lib/db"),
        import("../../core/services/analysis/builder"),
      ]);

    service = new AnalysisMetricService();
    Builder = builderModule.AnalysisBuilderService;
    dbPool = dbModule.dbPool;
  });

  afterAll(() => dbPool.end());

  // Every comparison the chart builder offers, each value with and without a
  // split, answers with finite numbers.
  it.each(
    (["tons", "drc", "vendors", "lines"] as const).flatMap((measure) =>
      (
        [
          ["month", undefined],
          ["monthOfYear", "year"],
          ["province", undefined],
          ["district", undefined],
          ["vendor", "material"],
          ["region", "quarter"],
        ] as const
      ).map(([by, split]) => ({ measure, by, split })),
    ),
  )("builds $measure by $by split by $split", async (query) => {
    const dataset = await new Builder({}, "th").load(
      {
        values: [{ measure: query.measure, kind: "column", axis: "left" }],
        by: query.by,
        split: query.split,
      },
      defaultWidgetSettings(metric("volume-monthly")),
    );
    const values =
      dataset.kind === "ranking"
        ? dataset.items.map((item) => item.value)
        : dataset.kind === "series"
          ? dataset.series.flatMap((line) => line.data)
          : [];

    expect(values.length).toBeGreaterThan(0);
    values.forEach((value) =>
      expect(value === null || Number.isFinite(value)).toBe(true),
    );
  });

  it.each(analysisMetrics.map((item) => item.id))(
    "%s loads, with a number for every point",
    async (id) => {
      const dataset = await load(id);

      expect(dataset, id).not.toBeNull();
      if (dataset?.kind === "ranking") {
        expect(dataset.items.length).toBeGreaterThan(0);
        dataset.items.forEach((item) =>
          expect(Number.isFinite(item.value), item.name).toBe(true),
        );
      } else if (dataset?.kind === "series") {
        expect(dataset.series.length).toBeGreaterThan(0);
        dataset.series.forEach((line) =>
          line.data.forEach((point) =>
            expect(point === null || Number.isFinite(point), line.name).toBe(
              true,
            ),
          ),
        );
      }
    },
  );

  it("volume rankings total every line they rank", async () => {
    const expected = {
      "volume-by-material": await value(
        `SELECT ${tons} AS value ${purchaseLines}`,
      ),
      "volume-by-factory": await value(
        `SELECT ${tons} AS value ${purchaseLines} AND ${factory} IS NOT NULL`,
      ),
      "volume-by-province": await value(
        `SELECT ${tons} AS value ${purchaseLines} AND ${factory} IS NOT NULL`,
      ),
      "volume-by-vendor": await value(
        `SELECT ${tons} AS value ${purchaseLines} AND NULLIF(TRIM(\`Vendor\`), '') IS NOT NULL`,
      ),
    };

    for (const [id, total] of Object.entries(expected)) {
      const dataset = await load(id);

      expect(dataset?.kind).toBe("ranking");
      expectClose(dataset?.summary ?? null, total, 0.01, id);
    }
  });

  it("monthly volume, all factories together, totals the dated lines", async () => {
    const dataset = await load("volume-monthly", {
      split: "total",
      summary: "total",
    });
    const total = await value(
      `SELECT ${tons} AS value ${purchaseLines}
         AND \`Document Date\` IS NOT NULL AND ${factory} IS NOT NULL`,
    );

    expectClose(dataset?.summary ?? null, total, 0.01, "total volume");
  });

  it("%DRC by factory averages every %DRC line, weighted by quantity", async () => {
    const dataset = await load("drc-by-factory");
    const overall = await value(
      `SELECT ${weightedDrc} AS value ${drcLines} AND ${factory} IS NOT NULL`,
    );

    expectClose(dataset?.summary ?? null, overall, 0.01, "overall %DRC");
  });

  it("monthly %DRC, all factories together, matches the latest month's lines", async () => {
    const dataset = await load("drc-monthly", {
      split: "total",
      summary: "latest",
    });
    const [[{ month }]] = await dbPool.query<
      (RowDataPacket & { month: string })[]
    >(
      `SELECT MAX(DATE_FORMAT(\`Document Date\`, '%Y-%m')) AS month ${drcLines}
         AND ${factory} IS NOT NULL`,
    );
    const latest = await value(
      `SELECT ${weightedDrc} AS value ${drcLines}
         AND ${factory} IS NOT NULL
         AND DATE_FORMAT(\`Document Date\`, '%Y-%m') = ?`,
      [month],
    );

    expectClose(dataset?.summary ?? null, latest, 0.01, "latest month %DRC");
  });
});
