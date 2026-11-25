import type { ResultSetHeader, RowDataPacket } from "mysql2";
import type { Pool } from "mysql2/promise";
import type { AnalysisViewService as AnalysisViewServiceType } from "../../core/services/analysis/views";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

// Report templates: a personal one changed or deleted only by its maker; a
// shared one, including the reports that started as built-ins, only by
// admins and above. Writes rows of its own and removes them again, so it
// leaves the table as it found it. Needs a real database; skipped where
// DB_HOST isn't set.
const hasDb = Boolean(process.env.DB_HOST);
// Users no real employee id will ever be.
const maker = { fsId: "vitest-maker", name: "Vitest Maker", email: "" };
const stranger = {
  fsId: "vitest-stranger",
  name: "Vitest Stranger",
  email: "",
};
const admin = { fsId: "vitest-admin", name: "Vitest Admin", email: "" };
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
    const users = [maker.fsId, stranger.fsId, admin.fsId];

    await dbPool.query(
      "DELETE FROM `tb_analysis_views` WHERE `name` LIKE ? OR `owner` IN (?) OR `created_by` IN (?) OR `template_key` LIKE ?",
      [`${prefix}%`, users, users, `${prefix}%`],
    );
    await dbPool.query(
      "DELETE FROM `tb_analysis_view_history` WHERE `user_id` IN (?)",
      [users],
    );
    await dbPool.end();
  });

  const find = async (
    user: { fsId: string } | null,
    id: number,
    canManageShared = false,
  ) =>
    (await service.list(user?.fsId ?? null, "th", canManageShared)).find(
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
    // Someone else, even an admin, can neither change nor delete it.
    expect(
      await service.update(
        id,
        { name: `${prefix} taken`, query: "?w=b", scope: "shared" },
        admin,
        true,
      ),
    ).toBe(false);
    expect(await service.delete(id, admin, true)).toBe(false);
    expect((await find(maker, id))?.name).toBe(`${prefix} mine`);
  });

  it("lets everyone open a shared template, but only admins change it", async () => {
    const id = await service.create(
      { name: `${prefix} ours`, query: "?w=a", scope: "shared" },
      maker,
    );

    // Not an admin: neither its maker nor anyone else.
    for (const user of [maker, stranger]) {
      expect(await find(user, id)).toMatchObject({
        scope: "shared",
        canEdit: false,
      });
      expect(
        await service.update(
          id,
          { name: `${prefix} hijacked`, query: "?w=b", scope: "shared" },
          user,
        ),
      ).toBe(false);
      expect(await service.delete(id, user)).toBe(false);
    }
    expect((await find(stranger, id))?.name).toBe(`${prefix} ours`);

    // An admin may change it; made personal, it stays shared instead of
    // becoming the admin's own.
    expect(await find(admin, id, true)).toMatchObject({ canEdit: true });
    expect(
      await service.update(
        id,
        { name: `${prefix} changed`, query: "?w=c", scope: "personal" },
        admin,
        true,
      ),
    ).toBe(true);
    expect(await find(stranger, id)).toMatchObject({
      name: `${prefix} changed`,
      scope: "shared",
    });
    expect(await service.delete(id, admin, true)).toBe(true);
    expect(await find(maker, id)).toBeUndefined();

    // Its history: made by its maker, changed and deleted by the admin; the
    // refused changes left nothing.
    expect(await historyOf(id)).toMatchObject([
      { action: "create", name: `${prefix} ours`, userId: maker.fsId },
      {
        action: "update",
        name: `${prefix} changed`,
        previousName: `${prefix} ours`,
        userId: admin.fsId,
      },
      { action: "delete", name: `${prefix} changed`, userId: admin.fsId },
    ]);
  });

  it("adds nothing to the history when a save changes nothing", async () => {
    const input = {
      name: `${prefix} same-save`,
      query: "?w=a",
      scope: "shared" as const,
    };
    const id = await service.create(input, admin);

    expect(await service.update(id, input, admin, true)).toBe(true);
    expect(await historyOf(id)).toHaveLength(1);
  });

  it("treats a report that started as a built-in as a shared template", async () => {
    // A row of a made-up built-in, as the real ones are stored.
    const [result] = await dbPool.query<ResultSetHeader>(
      "INSERT INTO `tb_analysis_views` (`name`, `query`, `scope`, `owner`, `created_by`, `template_key`) VALUES (?, '?w=a', 'shared', '', ?, ?)",
      [`${prefix} report`, maker.fsId, `${prefix}-report`],
    );
    const id = result.insertId;

    expect(
      await service.update(
        id,
        { name: `${prefix} edited`, query: "?w=b", scope: "shared" },
        stranger,
      ),
    ).toBe(false);
    // An admin may change it, but not make it personal: everyone has it.
    expect(
      await service.update(
        id,
        { name: `${prefix} edited`, query: "?w=b", scope: "personal" },
        admin,
        true,
      ),
    ).toBe(true);
    const [[row]] = await dbPool.query<RowDataPacket[]>(
      "SELECT `name`, `query`, `scope`, `hidden` FROM `tb_analysis_views` WHERE `id` = ?",
      [id],
    );

    expect(row).toMatchObject({
      name: `${prefix} edited`,
      query: "?w=b",
      scope: "shared",
      hidden: 0,
    });
    // Deleting it hides it: without its row the built-in would show again.
    expect(await service.delete(id, admin, true)).toBe(true);
    const [[hidden]] = await dbPool.query<RowDataPacket[]>(
      "SELECT `hidden` FROM `tb_analysis_views` WHERE `id` = ?",
      [id],
    );

    expect(hidden).toMatchObject({ hidden: 1 });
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
