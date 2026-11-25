import { beforeEach, describe, expect, it, vi } from "vitest";

const mock = vi.hoisted(() => ({
  query: vi.fn(async (..._args: unknown[]) => [[], []]),
}));

vi.mock("@/src/lib/db", () => ({ dbPool: { query: mock.query } }));
vi.mock("@/src/core/services/dashboard/summaryTables", () => ({
  readMaterialRevision: async () => "revision",
  ensureMaterialSummary: async () => undefined,
}));
vi.mock("@/src/lib/queryCache", () => ({
  cached: (_key: string, load: () => Promise<unknown>) => load(),
}));

import { MaterialQueryService } from "@/src/core/services/dashboard/materialQuery";
import { sourceToken } from "@/src/core/services/dashboard/sql";

class ProbeService extends MaterialQueryService {
  run(sql: string, params: unknown[] = []) {
    return this.query(sql, params);
  }
}

const sentSql = () => {
  expect(mock.query).toHaveBeenCalledTimes(1);
  const args = mock.query.mock.calls[0];

  // Sent whole: mysql2 must not format it a second time.
  expect(args).toHaveLength(1);

  return args[0] as string;
};

describe("MaterialQueryService.query", () => {
  beforeEach(() => mock.query.mockClear());

  it("fills the caller's placeholders around the filtered source", async () => {
    await new ProbeService({ vendors: ["V1"], fromDate: "2025-01-01" }).run(
      `SELECT ? AS a FROM ${sourceToken} WHERE x = ? UNION SELECT ? FROM ${sourceToken}`,
      [1, "two", 3],
    );
    const sql = sentSql();

    expect(sql).toMatch(/^SELECT 1 AS a FROM \(SELECT \* FROM/);
    expect(sql).toContain("WHERE x = 'two' UNION SELECT 3 FROM (SELECT");
    expect(sql.match(/'V1'/g)).toHaveLength(2);
    expect(sql.match(/'2025-01-01'/g)).toHaveLength(2);
  });

  it("keeps a ? inside a filter value as text", async () => {
    await new ProbeService({ vendors: ["A?B"] }).run(
      `SELECT * FROM ${sourceToken} WHERE y = ?`,
      [7],
    );
    const sql = sentSql();

    expect(sql).toContain("'A?B'");
    expect(sql).toMatch(/WHERE y = 7$/);
  });

  it("escapes filter values", async () => {
    await new ProbeService({ vendors: ["x' OR 1=1 -- "] }).run(
      `SELECT * FROM ${sourceToken}`,
    );

    expect(sentSql()).toContain("'x\\' OR 1=1 -- '");
  });

  it("uses the base source as is without a filter", async () => {
    await new ProbeService().run(`SELECT * FROM ${sourceToken}`);

    expect(sentSql()).toBe("SELECT * FROM `tb_material_summary`");
  });

  it("refuses a value holding the source token", async () => {
    await expect(
      new ProbeService().run(`SELECT ?`, [`a${sourceToken}`]),
    ).rejects.toThrow();
    expect(mock.query).not.toHaveBeenCalled();
  });
});
