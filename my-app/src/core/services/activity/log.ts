import type { RowDataPacket } from "mysql2";
import type {
  ActivityAction,
  ActivityEntryModel,
  LogFilter,
  LogPage,
  LogUserOption,
  TemplateHistoryAction,
  TemplateHistoryEntryModel,
} from "@/src/core/models/activity";
import type { AnalysisViewScope } from "@/src/core/models/analysis";

import { dbPool } from "@/src/lib/db";

export const activityLogTableName = "tb_activity_log";
export const viewHistoryTableName = "tb_analysis_view_history";
export const logPageSize = 50;

/** One thing someone did, to write to the log. */
export type ActivityRecord = {
  /** Who did it; null for someone not signed in (a failed sign-in). */
  user: { fsId: string; name: string } | null;
  action: ActivityAction;
  path?: string;
  target?: string;
  detail?: string;
  ip?: string;
  /** When, where it happened earlier than it is written; now otherwise. */
  at?: Date;
};

// What fits in each column (see sql/2026-11-25-activity-log.sql).
const clip = (value: string | undefined, length: number) =>
  (value ?? "").replace(/\s+/g, " ").trim().slice(0, length);

const isoDate = (value: Date | string) => new Date(value).toISOString();

const datePattern = /^\d{4}-\d{2}-\d{2}$/;

// The WHERE clause for the filter: the user, the dates (both days
// included), and words in any of `searchColumns`.
const whereOf = (
  filter: LogFilter,
  searchColumns: string[],
  extra: { sql: string; args: unknown[] }[] = [],
) => {
  const parts: string[] = [];
  const args: unknown[] = [];

  if (filter.userId) {
    parts.push("`user_id` = ?");
    args.push(filter.userId);
  }
  if (filter.from && datePattern.test(filter.from)) {
    parts.push("`created_at` >= ?");
    args.push(filter.from);
  }
  if (filter.to && datePattern.test(filter.to)) {
    parts.push("`created_at` < DATE_ADD(?, INTERVAL 1 DAY)");
    args.push(filter.to);
  }
  const search = filter.search?.trim();

  if (search) {
    parts.push(
      `(${searchColumns.map((column) => `\`${column}\` LIKE ?`).join(" OR ")})`,
    );
    searchColumns.forEach(() => args.push(`%${search}%`));
  }
  extra.forEach((part) => {
    parts.push(part.sql);
    args.push(...part.args);
  });

  return {
    sql: parts.length ? `WHERE ${parts.join(" AND ")}` : "",
    args,
  };
};

const pageOf = (filter: LogFilter) =>
  Number.isSafeInteger(filter.page) && filter.page > 0 ? filter.page : 1;

type ActivityRow = RowDataPacket & {
  id: number;
  createdAt: Date | string;
  userId: string;
  userName: string;
  action: ActivityAction;
  path: string;
  target: string;
  detail: string;
  ip: string;
};

type HistoryRow = RowDataPacket & {
  id: number;
  viewId: number;
  action: TemplateHistoryAction;
  createdAt: Date | string;
  name: string;
  scope: AnalysisViewScope;
  query: string;
  previousName: string | null;
  previousScope: AnalysisViewScope | null;
  previousQuery: string | null;
  userId: string;
  userName: string;
  userEmail: string;
};

/**
 * The system's activity log: who opened which page, clicked what, signed
 * in or out, and changed what. Writing never fails the work being logged:
 * callers catch (see lib/activity).
 */
export class ActivityLogService {
  async record(records: ActivityRecord[]) {
    if (!records.length) return;
    await dbPool.query(
      `
        INSERT INTO \`${activityLogTableName}\`
          (\`created_at\`, \`user_id\`, \`user_name\`, \`action\`, \`path\`,
           \`target\`, \`detail\`, \`ip\`)
        VALUES ?
      `,
      [
        records.map((record) => [
          record.at ?? new Date(),
          clip(record.user?.fsId, 64),
          clip(record.user?.name, 255),
          record.action,
          clip(record.path, 512),
          clip(record.target, 255),
          clip(record.detail, 1024),
          clip(record.ip, 64),
        ]),
      ],
    );
  }

  /** A page of the log, newest first. */
  async list(filter: LogFilter): Promise<LogPage<ActivityEntryModel>> {
    const page = pageOf(filter);
    const where = whereOf(
      filter,
      ["target", "path", "detail", "user_name"],
      filter.action ? [{ sql: "`action` = ?", args: [filter.action] }] : [],
    );
    const [[rows], [[count]]] = await Promise.all([
      dbPool.query<ActivityRow[]>(
        `
          SELECT \`id\`, \`created_at\` AS createdAt, \`user_id\` AS userId,
            \`user_name\` AS userName, \`action\`, \`path\`, \`target\`,
            \`detail\`, \`ip\`
          FROM \`${activityLogTableName}\`
          ${where.sql}
          ORDER BY \`created_at\` DESC, \`id\` DESC
          LIMIT ? OFFSET ?
        `,
        [...where.args, logPageSize, (page - 1) * logPageSize],
      ),
      dbPool.query<(RowDataPacket & { total: number })[]>(
        `SELECT COUNT(*) AS total FROM \`${activityLogTableName}\` ${where.sql}`,
        where.args,
      ),
    ]);

    return {
      entries: rows.map((row) => ({
        id: Number(row.id),
        at: isoDate(row.createdAt),
        userId: row.userId,
        userName: row.userName,
        action: row.action,
        path: row.path,
        target: row.target,
        detail: row.detail,
        ip: row.ip,
      })),
      total: Number(count.total),
      page,
      size: logPageSize,
    };
  }

  /** Everyone in the activity log or the template history, by name. */
  async users(): Promise<LogUserOption[]> {
    const [rows] = await dbPool.query<
      (RowDataPacket & { id: string; name: string })[]
    >(
      `
        SELECT \`user_id\` AS id, MAX(\`user_name\`) AS name FROM (
          SELECT \`user_id\`, \`user_name\` FROM \`${activityLogTableName}\`
            WHERE \`user_id\` <> ''
            GROUP BY \`user_id\`, \`user_name\`
          UNION
          SELECT \`user_id\`, \`user_name\` FROM \`${viewHistoryTableName}\`
            GROUP BY \`user_id\`, \`user_name\`
        ) people
        GROUP BY \`user_id\`
        ORDER BY name ASC
      `,
    );

    return rows.map((row) => ({ id: row.id, name: row.name || row.id }));
  }
}

/** Who made, changed and deleted the custom page's report templates. */
export class TemplateHistoryService {
  /** A page of the history, newest first. */
  async list(filter: LogFilter): Promise<LogPage<TemplateHistoryEntryModel>> {
    const page = pageOf(filter);
    const extra: { sql: string; args: unknown[] }[] = [];

    if (filter.viewId) {
      extra.push({ sql: "`view_id` = ?", args: [filter.viewId] });
    }
    if (filter.action) {
      extra.push({ sql: "`action` = ?", args: [filter.action] });
    }
    const where = whereOf(
      filter,
      ["name", "previous_name", "user_name", "user_email"],
      extra,
    );
    const [[rows], [[count]]] = await Promise.all([
      dbPool.query<HistoryRow[]>(
        `
          SELECT \`id\`, \`view_id\` AS viewId, \`action\`,
            \`created_at\` AS createdAt, \`name\`, \`scope\`, \`query\`,
            \`previous_name\` AS previousName,
            \`previous_scope\` AS previousScope,
            \`previous_query\` AS previousQuery,
            \`user_id\` AS userId, \`user_name\` AS userName,
            \`user_email\` AS userEmail
          FROM \`${viewHistoryTableName}\`
          ${where.sql}
          ORDER BY \`created_at\` DESC, \`id\` DESC
          LIMIT ? OFFSET ?
        `,
        [...where.args, logPageSize, (page - 1) * logPageSize],
      ),
      dbPool.query<(RowDataPacket & { total: number })[]>(
        `SELECT COUNT(*) AS total FROM \`${viewHistoryTableName}\` ${where.sql}`,
        where.args,
      ),
    ]);

    return {
      entries: rows.map((row) => ({
        id: Number(row.id),
        viewId: Number(row.viewId),
        action: row.action,
        at: isoDate(row.createdAt),
        name: row.name,
        scope: row.scope,
        query: row.query,
        previousName: row.previousName,
        previousScope: row.previousScope,
        previousQuery: row.previousQuery,
        userId: row.userId,
        userName: row.userName,
        userEmail: row.userEmail,
      })),
      total: Number(count.total),
      page,
      size: logPageSize,
    };
  }
}
