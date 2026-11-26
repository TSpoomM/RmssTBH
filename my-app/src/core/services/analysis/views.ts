import type { ResultSetHeader, RowDataPacket } from "mysql2";
import type { PoolConnection } from "mysql2/promise";
import type { TemplateHistoryAction } from "@/src/core/models/activity";
import type {
  AnalysisViewModel,
  AnalysisViewScope,
} from "@/src/core/models/analysis";
import type { SessionUser } from "@/src/lib/auth/token";
import type { LanguageMode } from "@/src/lib/navigation";

import { getPresetLabel } from "@/src/components/pages/analysis/presetPresentation";
import { analysisReportTemplates } from "@/src/core/domain/analysis/presets";
import { presetToWidgets } from "@/src/core/domain/analysis/widgets";
import { viewHistoryTableName } from "@/src/core/services/activity/log";
import { buildAnalysisQuery } from "@/src/lib/analysisQuery";
import {
  employeeNameJoin,
  employeeNameSql,
  fsIdNumber,
} from "@/src/core/services/auth/employees";
import { dbPool } from "@/src/lib/db";

export const analysisViewTableName = "tb_analysis_views";
export const maxAnalysisViewNameLength = 80;
/** The longest query the table's `query` column holds. */
export const maxAnalysisViewQueryLength = 2048;

type AnalysisViewRow = RowDataPacket & {
  id: number;
  name: string;
  query: string;
  scope: AnalysisViewScope;
  owner: string;
  createdBy: string;
  createdByName: string | null;
  templateKey: string | null;
  hidden: number;
  updatedAt: Date | string | null;
};

/** What a template is saved as. */
export type AnalysisViewInput = {
  name: string;
  query: string;
  scope: AnalysisViewScope;
};

// A built-in template's own id is its place in the list, negative. Built-ins
// are read-only; one edited before that rule keeps its row (positive id).
export const builtInViewId = (index: number) => -(index + 1);

const isoDate = (value: Date | string | null) =>
  new Date(value ?? Date.now()).toISOString();

/*
 * Who may save over, rename or delete a template: a personal one, its maker
 * (`created_by`, the user's fs_id; or its owner, for one saved before
 * sign-in existed); a shared one, including the reports that started as
 * built-ins, only admins and above (`canManageShared`). `?` is the user,
 * twice.
 */
const editableBy = (canManageShared: boolean) => `
  ((\`scope\` = 'personal'
    AND (\`created_by\` = ? OR (\`created_by\` = '' AND \`owner\` = ?)))${
      canManageShared ? " OR `scope` = 'shared'" : ""
    })
`;

/** Who saves or deletes a template: the signed-in user. */
export type ViewActor = Pick<SessionUser, "fsId" | "name" | "email">;

type ViewSnapshot = RowDataPacket & AnalysisViewInput;

const inTransaction = async <T>(
  work: (connection: PoolConnection) => Promise<T>,
) => {
  const connection = await dbPool.getConnection();

  try {
    await connection.beginTransaction();
    const result = await work(connection);

    await connection.commit();

    return result;
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
};

// The template as it is, held until the transaction ends, when `user` may
// change it; null otherwise.
const lockEditable = async (
  connection: PoolConnection,
  id: number,
  user: string,
  canManageShared: boolean,
) => {
  const [rows] = await connection.query<
    (ViewSnapshot & { createdBy: string; templateKey: string | null })[]
  >(
    `
      SELECT \`name\`, \`scope\`, \`query\`, \`created_by\` AS createdBy,
        \`template_key\` AS templateKey
      FROM \`${analysisViewTableName}\`
      WHERE \`id\` = ? AND ${editableBy(canManageShared)}
      FOR UPDATE
    `,
    [id, user, user],
  );
  const row = rows[0];

  if (!row) return null;
  const { createdBy, templateKey, ...view } = row;

  return { view: view as ViewSnapshot, createdBy, templateKey };
};

// One version in the template's history: as it became, and for a change,
// each part that changed as it was before.
const writeHistory = async (
  connection: PoolConnection,
  id: number,
  action: TemplateHistoryAction,
  view: AnalysisViewInput,
  actor: ViewActor,
  before?: AnalysisViewInput,
) => {
  const previous = <K extends keyof AnalysisViewInput>(key: K) =>
    before && before[key] !== view[key] ? before[key] : null;

  await connection.query(
    `
      INSERT INTO \`${viewHistoryTableName}\`
        (\`view_id\`, \`action\`, \`name\`, \`scope\`, \`query\`,
         \`previous_name\`, \`previous_scope\`, \`previous_query\`,
         \`user_id\`, \`user_name\`, \`user_email\`)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `,
    [
      id,
      action,
      view.name,
      view.scope,
      view.query,
      previous("name"),
      previous("scope"),
      previous("query"),
      actor.fsId,
      actor.name.slice(0, 255),
      actor.email.slice(0, 255),
    ],
  );
};

/**
 * Report templates of the custom page. Built-ins and shared ones everyone
 * sees; personal ones only their maker. Only a template's maker may change
 * or delete it (see `editableBy`); others save a copy of their own.
 */
export class AnalysisViewService {
  /**
   * Templates are a convenience: when their table cannot be reached the
   * workspace still works, with only the built-ins to open.
   */
  async listOrNone(
    user: string | null,
    language: LanguageMode,
    canManageShared = false,
  ): Promise<AnalysisViewModel[]> {
    try {
      return await this.list(user, language, canManageShared);
    } catch (error) {
      console.error("loading saved analysis views failed", error);

      return this.merge([], user, language, canManageShared);
    }
  }

  /** The built-ins, then shared and personal templates, each by name. */
  async list(
    user: string | null,
    language: LanguageMode,
    canManageShared = false,
  ): Promise<AnalysisViewModel[]> {
    // The maker's name in the page's language, else their username. Only
    // an employee id is looked up: old rows may hold a browser's id.
    const maker = "IF(v.`created_by` REGEXP '^[0-9]+$', v.`created_by`, NULL)";
    const [rows] = await dbPool.query<AnalysisViewRow[]>(
      `
        SELECT v.\`id\`, v.\`name\`, v.\`query\`, v.\`scope\`, v.\`owner\`,
          v.\`created_by\` AS createdBy,
          ${employeeNameSql(
            language,
            `(SELECT u.\`userInv\` FROM \`db_tbh_user\` u
              WHERE ${fsIdNumber("u.`fs_id`")} = ${fsIdNumber(maker)} LIMIT 1)`,
          )} AS createdByName,
          v.\`template_key\` AS templateKey, v.\`hidden\`,
          v.\`updated_at\` AS updatedAt
        FROM \`${analysisViewTableName}\` v
        ${employeeNameJoin(maker)}
        WHERE v.\`scope\` = 'shared'
          OR (v.\`scope\` = 'personal' AND v.\`owner\` = ?)
        ORDER BY v.\`name\` ASC
      `,
      [user ?? ""],
    );

    return this.merge(rows, user, language, canManageShared);
  }

  private merge(
    rows: AnalysisViewRow[],
    user: string | null,
    language: LanguageMode,
    canManageShared: boolean,
  ): AnalysisViewModel[] {
    const toView = (row: AnalysisViewRow): AnalysisViewModel => ({
      id: Number(row.id),
      name: row.name,
      query: row.query,
      scope: row.scope,
      templateId: row.templateKey ?? undefined,
      createdBy: row.createdByName?.trim() || null,
      isMine: !!user && row.createdBy === user,
      canEdit:
        !!user &&
        (row.scope === "shared"
          ? canManageShared
          : row.createdBy === user ||
            (row.createdBy === "" && row.owner === user)),
      updatedAt: isoDate(row.updatedAt),
    });
    const builtIns = analysisReportTemplates.flatMap((template, index) => {
      const row = rows.find((item) => item.templateKey === template.id);

      if (row) return row.hidden ? [] : [toView(row)];

      return [
        {
          id: builtInViewId(index),
          name: getPresetLabel(template, language),
          query: buildAnalysisQuery(presetToWidgets(template.widgets)),
          scope: "shared" as const,
          templateId: template.id,
          createdBy: null,
          isMine: false,
          canEdit: false,
          updatedAt: isoDate(null),
        },
      ];
    });

    return [
      ...builtIns,
      ...rows
        .filter((row) => !row.templateKey && row.scope === "shared")
        .map(toView),
      ...rows.filter((row) => row.scope === "personal").map(toView),
    ];
  }

  /**
   * A new template by `actor`; throws ER_DUP_ENTRY when its name is taken
   * there. Its history starts with it.
   */
  async create(input: AnalysisViewInput, actor: ViewActor) {
    return inTransaction(async (connection) => {
      const [result] = await connection.query<ResultSetHeader>(
        `
          INSERT INTO \`${analysisViewTableName}\`
            (\`name\`, \`query\`, \`scope\`, \`owner\`, \`created_by\`)
          VALUES (?, ?, ?, ?, ?)
        `,
        [
          input.name,
          input.query,
          input.scope,
          input.scope === "personal" ? actor.fsId : "",
          actor.fsId,
        ],
      );

      await writeHistory(connection, result.insertId, "create", input, actor);

      return result.insertId;
    });
  }

  /**
   * Overwrites a template: its name, charts, and who sees it. False when
   * there is no such template, or `actor` may not change it (someone
   * else's, or a built-in); throws ER_DUP_ENTRY when the name is taken. A
   * template with no maker yet becomes `actor`'s. What changed goes to its
   * history.
   */
  async update(
    id: number,
    changes: AnalysisViewInput,
    actor: ViewActor,
    canManageShared = false,
  ): Promise<boolean> {
    if (id <= 0) return false;

    return inTransaction(async (connection) => {
      const locked = await lockEditable(
        connection,
        id,
        actor.fsId,
        canManageShared,
      );

      if (!locked) return false;
      const before = locked.view;
      // An admin changing someone else's shared template keeps it shared:
      // made personal, it would become the admin's own. A report that
      // started as a built-in stays shared: everyone has it.
      const input: AnalysisViewInput =
        locked.templateKey ||
        (locked.createdBy && locked.createdBy !== actor.fsId)
          ? { ...changes, scope: "shared" }
          : changes;

      await connection.query(
        `
          UPDATE \`${analysisViewTableName}\`
          SET \`name\` = ?, \`query\` = ?, \`hidden\` = 0, \`scope\` = ?,
            \`owner\` = ?,
            \`created_by\` = IF(\`created_by\` = '', ?, \`created_by\`)
          WHERE \`id\` = ?
        `,
        [
          input.name,
          input.query,
          input.scope,
          input.scope === "personal" ? actor.fsId : "",
          actor.fsId,
          id,
        ],
      );
      const isChanged =
        before.name !== input.name ||
        before.scope !== input.scope ||
        before.query !== input.query;

      if (isChanged) {
        await writeHistory(connection, id, "update", input, actor, before);
      }

      return true;
    });
  }

  /**
   * Deletes a template; false when `actor` may not (see `update`). Its
   * history keeps it as it was.
   */
  async delete(
    id: number,
    actor: ViewActor,
    canManageShared = false,
  ): Promise<boolean> {
    if (id <= 0) return false;

    return inTransaction(async (connection) => {
      const locked = await lockEditable(
        connection,
        id,
        actor.fsId,
        canManageShared,
      );

      if (!locked) return false;
      const before = locked.view;

      // A report that started as a built-in is hidden, not deleted: without
      // its row the built-in would show again.
      await connection.query(
        locked.templateKey
          ? `UPDATE \`${analysisViewTableName}\` SET \`hidden\` = 1 WHERE \`id\` = ?`
          : `DELETE FROM \`${analysisViewTableName}\` WHERE \`id\` = ?`,
        [id],
      );
      await writeHistory(connection, id, "delete", before, actor);

      return true;
    });
  }

  /**
   * Hands one owner's personal templates to another: a browser's, saved
   * before sign-in, to the user who signs in on it. Where the user already
   * has a template of the same name, the browser's copy stays behind.
   */
  async transferOwner(from: string, to: string) {
    await dbPool.query(
      `
        UPDATE IGNORE \`${analysisViewTableName}\`
        SET \`owner\` = ?, \`created_by\` = ?
        WHERE \`scope\` = 'personal' AND \`owner\` = ?
      `,
      [to, to, from],
    );
  }
}
