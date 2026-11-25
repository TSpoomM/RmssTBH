import type { RowDataPacket } from "mysql2";
import type { Pool } from "mysql2/promise";
import type { AnalysisViewService as AnalysisViewServiceType } from "../../core/services/analysis/views";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { analysisReportTemplates } from "@/src/core/domain/analysis/presets";

// Report templates: shared and personal, each changed or deleted only by
// its maker, and the built-ins read-only. Writes rows of its own and
// removes them again, so it leaves the table as it found it. Needs a real
// database; skipped where DB_HOST isn't set.
const hasDb = Boolean(process.env.DB_HOST);
// Users no real employee id will ever be.
const maker = { fsId: "vitest-maker", name: "Vitest Maker", email: "" };
const stranger = {
  fsId: "vitest-stranger",
  name: "Vitest Stranger",
  email: "",
};
const prefix = `vitest-${Date.now()}`;

describe.skipIf(!hasDb)("AnalysisViewService — report templates", () => {
  let service: AnalysisViewServiceType;
  let dbPool: Pool;

  beforeAll(async () => {
    const [views, dbModule] = await Promise.all([
      import("../../core/services/analysis/views"),
      import("@/src/lib/db"),
    ]);

    service = new views.AnalysisViewService();
    dbPool = dbModule.dbPool;
  });

  afterAll(async () => {
    const users = [maker.fsId, stranger.fsId];

    await dbPool.query(
      "DELETE FROM `tb_analysis_views` WHERE `name` LIKE ? OR `owner` IN (?) OR `created_by` IN (?)",
      [`${prefix}%`, users, users],
    );
    await dbPool.query(
      "DELETE FROM `tb_analysis_view_history` WHERE `user_id` IN (?)",
      [users],
    );
    await dbPool.end();
  });

  const find = async (user: { fsId: string } | null, id: number) =>
    (await service.list(user?.fsId ?? null, "th")).find(
      (view) => view.id === id,
    );

  const historyOf = async (id: number) => {
    const [rows] = await dbPool.query<RowDataPacket[]>(
      "SELECT `action`, `name`, `previous_name` AS previousName, `previous_scope` AS previousScope, `user_id` AS userId FROM `tb_analysis_view_history` WHERE `view_id` = ? ORDER BY `id`",
      [id],
    );

    return rows;
  };

  it("keeps a personal template to its maker", async () => {
    const id = await service.create(
      { name: `${prefix} mine`, query: "?w=a", scope: "personal" },
      maker,
    );

    expect(await find(maker, id)).toMatchObject({
      isMine: true,
      canEdit: true,
    });
    expect(await find(stranger, id)).toBeUndefined();
    // Someone else can neither change nor delete it.
    expect(
      await service.update(
        id,
        { name: `${prefix} taken`, query: "?w=b", scope: "shared" },
        stranger,
      ),
    ).toBe(false);
    expect(await service.delete(id, stranger)).toBe(false);
    expect((await find(maker, id))?.name).toBe(`${prefix} mine`);
  });

  it("lets everyone open a shared template, but only its maker change it", async () => {
    const id = await service.create(
      { name: `${prefix} ours`, query: "?w=a", scope: "shared" },
      maker,
    );

    expect(await find(stranger, id)).toMatchObject({
      scope: "shared",
      isMine: false,
      canEdit: false,
    });
    expect(
      await service.update(
        id,
        { name: `${prefix} hijacked`, query: "?w=b", scope: "personal" },
        stranger,
      ),
    ).toBe(false);
    expect(await service.delete(id, stranger)).toBe(false);
    expect((await find(stranger, id))?.name).toBe(`${prefix} ours`);

    // Its maker may change it, and make it personal (others lose it).
    expect(
      await service.update(
        id,
        { name: `${prefix} back`, query: "?w=c", scope: "personal" },
        maker,
      ),
    ).toBe(true);
    expect(await find(stranger, id)).toBeUndefined();
    expect(await service.delete(id, maker)).toBe(true);
    expect(await find(maker, id)).toBeUndefined();

    // Its history: made, changed, deleted, each by its maker; the refused
    // changes left nothing.
    expect(await historyOf(id)).toMatchObject([
      { action: "create", name: `${prefix} ours`, userId: maker.fsId },
      {
        action: "update",
        name: `${prefix} back`,
        previousName: `${prefix} ours`,
        previousScope: "shared",
        userId: maker.fsId,
      },
      { action: "delete", name: `${prefix} back`, userId: maker.fsId },
    ]);
  });

  it("adds nothing to the history when a save changes nothing", async () => {
    const input = {
      name: `${prefix} same-save`,
      query: "?w=a",
      scope: "shared" as const,
    };
    const id = await service.create(input, maker);

    expect(await service.update(id, input, maker)).toBe(true);
    expect(await historyOf(id)).toHaveLength(1);
  });

  it("gives a shared template saved before sign-in to the first who saves it", async () => {
    const id = await service.create(
      { name: `${prefix} old`, query: "?w=a", scope: "shared" },
      maker,
    );

    // As saved before makers were recorded.
    await dbPool.query(
      "UPDATE `tb_analysis_views` SET `created_by` = '' WHERE `id` = ?",
      [id],
    );
    expect(await find(stranger, id)).toMatchObject({ canEdit: true });
    expect(
      await service.update(
        id,
        { name: `${prefix} claimed`, query: "?w=b", scope: "shared" },
        stranger,
      ),
    ).toBe(true);
    expect(await find(stranger, id)).toMatchObject({ isMine: true });
    expect(await find(maker, id)).toMatchObject({ canEdit: false });
  });

  it("keeps the built-ins read-only", async () => {
    const builtIn = (await service.list(maker.fsId, "th")).find(
      (view) => view.id < 0 && view.templateId,
    );

    if (!builtIn) return;
    expect(builtIn.canEdit).toBe(false);
    expect(
      await service.update(
        builtIn.id,
        { name: `${prefix} edited`, query: "?w=x", scope: "shared" },
        maker,
      ),
    ).toBe(false);
    expect(await service.delete(builtIn.id, maker)).toBe(false);
    expect(
      (await service.list(stranger.fsId, "th")).filter(
        (view) => view.templateId === builtIn.templateId,
      ),
    ).toHaveLength(1);
    expect(analysisReportTemplates.length).toBeGreaterThan(0);
  });

  it("refuses a name already taken where the template lives", async () => {
    await service.create(
      { name: `${prefix} same`, query: "?w=a", scope: "shared" },
      maker,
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
});
