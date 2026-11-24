import type { Pool } from "mysql2/promise";
import type { AnalysisViewService as AnalysisViewServiceType } from "../../core/services/analysis/views";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { analysisReportTemplates } from "@/src/core/domain/analysis/presets";

// Report templates: shared and personal, and the built-ins edited and
// deleted through rows of their own. Writes rows of its own and removes them
// again (a built-in it touches is restored), so it leaves the table as it
// found it. Needs a real database; skipped where DB_HOST isn't set.
const hasDb = Boolean(process.env.DB_HOST);
const owner = "00000000-0000-4000-8000-000000000001";
const stranger = "00000000-0000-4000-8000-000000000002";
const prefix = `vitest-${Date.now()}`;

describe.skipIf(!hasDb)("AnalysisViewService — report templates", () => {
  let service: AnalysisViewServiceType;
  let dbPool: Pool;
  let builtInIndex = -1;

  beforeAll(async () => {
    const [views, dbModule] = await Promise.all([
      import("../../core/services/analysis/views"),
      import("@/src/lib/db"),
    ]);

    service = new views.AnalysisViewService();
    dbPool = dbModule.dbPool;
    // A built-in no one has edited, to edit and restore.
    const [rows] = await dbPool.query<
      (import("mysql2").RowDataPacket & { templateKey: string })[]
    >(
      "SELECT `template_key` AS templateKey FROM `tb_analysis_views` WHERE `template_key` IS NOT NULL",
    );
    const touched = new Set(rows.map((row) => row.templateKey));

    builtInIndex = analysisReportTemplates.findIndex(
      (template) => !touched.has(template.id),
    );
  });

  afterAll(async () => {
    await dbPool.query(
      "DELETE FROM `tb_analysis_views` WHERE `name` LIKE ? OR `owner` IN (?, ?)",
      [`${prefix}%`, owner, stranger],
    );
    if (builtInIndex >= 0) {
      await dbPool.query(
        "DELETE FROM `tb_analysis_views` WHERE `template_key` = ?",
        [analysisReportTemplates[builtInIndex].id],
      );
    }
    await dbPool.end();
  });

  it("keeps a personal template to its owner", async () => {
    const id = await service.create(
      { name: `${prefix} mine`, query: "?w=a", scope: "personal" },
      owner,
    );

    expect(
      (await service.list(owner, "th")).some((view) => view.id === id),
    ).toBe(true);
    expect(
      (await service.list(stranger, "th")).some((view) => view.id === id),
    ).toBe(false);
    // Someone else can neither change nor delete it.
    expect(
      await service.update(
        id,
        { name: `${prefix} taken`, query: "?w=b", scope: "shared" },
        stranger,
      ),
    ).toBe(false);
    await service.delete(id, stranger);
    expect(
      (await service.list(owner, "th")).find((view) => view.id === id)?.name,
    ).toBe(`${prefix} mine`);

    // Made shared by its owner, everyone sees it.
    expect(
      await service.update(
        id,
        { name: `${prefix} ours`, query: "?w=c", scope: "shared" },
        owner,
      ),
    ).toBe(true);
    expect(
      (await service.list(stranger, "th")).find((view) => view.id === id),
    ).toMatchObject({ name: `${prefix} ours`, query: "?w=c", scope: "shared" });

    await service.delete(id, stranger);
    expect(
      (await service.list(owner, "th")).some((view) => view.id === id),
    ).toBe(false);
  });

  it("refuses a name already taken where the template lives", async () => {
    await service.create(
      { name: `${prefix} same`, query: "?w=a", scope: "shared" },
      owner,
    );
    await expect(
      service.create(
        { name: `${prefix} same`, query: "?w=b", scope: "shared" },
        stranger,
      ),
    ).rejects.toMatchObject({ code: "ER_DUP_ENTRY" });
    // The same name is fine as someone's personal template.
    await expect(
      service.create(
        { name: `${prefix} same`, query: "?w=b", scope: "personal" },
        stranger,
      ),
    ).resolves.toBeGreaterThan(0);
  });

  it("edits a built-in in place, keeps it shared, and deletes it for good", async () => {
    if (builtInIndex < 0) return;
    const template = analysisReportTemplates[builtInIndex];
    const builtInId = -(builtInIndex + 1);
    const before = await service.list(null, "th");

    expect(before.find((view) => view.id === builtInId)).toMatchObject({
      templateId: template.id,
      scope: "shared",
    });

    expect(
      await service.update(
        builtInId,
        { name: `${prefix} edited`, query: "?w=x", scope: "personal" },
        owner,
      ),
    ).toBe(true);
    const edited = (await service.list(stranger, "th")).filter(
      (view) => view.templateId === template.id,
    );

    expect(edited).toHaveLength(1);
    expect(edited[0]).toMatchObject({
      name: `${prefix} edited`,
      query: "?w=x",
      scope: "shared",
    });
    expect(edited[0].id).toBeGreaterThan(0);

    await service.delete(edited[0].id, stranger);
    expect(
      (await service.list(owner, "th")).some(
        (view) => view.templateId === template.id,
      ),
    ).toBe(false);
  });
});
