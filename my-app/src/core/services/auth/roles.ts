import type { RowDataPacket } from "mysql2";
import type {
  RoleAccountModel,
  RoleAssignmentModel,
} from "@/src/core/models/roles";
import type { LanguageMode } from "@/src/lib/navigation";

import { dbPool } from "@/src/lib/db";
import { envSuperAdminIds, type Role } from "@/src/lib/auth/roles";

export const userRoleTableName = "tb_user_roles";

type StoredRole = "admin" | "super_admin";

const toRole = (stored: string | null | undefined): Role =>
  stored === "super_admin"
    ? "superAdmin"
    : stored === "admin"
      ? "admin"
      : "user";

const toStored = (role: Role): StoredRole | null =>
  role === "superAdmin" ? "super_admin" : role === "admin" ? "admin" : null;

type NameColumns = { nameTh: string | null; nameEn: string | null };
type RoleRow = RowDataPacket & { role: string };
type AssignmentRow = RowDataPacket &
  NameColumns & {
    fsId: string;
    role: string;
    userName: string | null;
    updatedBy: string;
    updatedAt: Date | string | null;
  };
type AccountRow = RowDataPacket &
  NameColumns & {
    fsId: number | string;
    userName: string;
  };

declare global {
  var userRoleCache: Map<string, { role: Role; expiresAt: number }> | undefined;
}

// Roles are read on every request, so each is kept a short while. A change
// made on this server shows at once (its entry is dropped); one made on
// another server shows within this long.
const cacheMs = 30_000;
const cache = (globalThis.userRoleCache ??= new Map());

const isMissingTable = (error: unknown) =>
  typeof error === "object" &&
  error !== null &&
  "code" in error &&
  error.code === "ER_NO_SUCH_TABLE";

let warnedMissingTable = false;

// An fs_id as a number, to join on. The tables keep it as numbers or as text
// in different collations (`tb_user_roles` takes the server's default), and
// text in two collations cannot be compared; numbers always can.
const fsIdNumber = (column: string) => `CAST(${column} AS UNSIGNED)`;

// Employees' names in Thai and English (`tb_employee_list`), one row per
// fs_id, joined as `e` on `column` (an fs_id).
const employeeNameJoin = (column: string) => `
  LEFT JOIN (
    SELECT ${fsIdNumber("`fs_id`")} AS fsId,
      MIN(NULLIF(TRIM(\`emp_name\`), '')) AS nameTh,
      MIN(NULLIF(TRIM(\`emp_name_en\`), '')) AS nameEn
    FROM \`tb_employee_list\`
    GROUP BY ${fsIdNumber("`fs_id`")}
  ) e ON e.fsId = ${fsIdNumber(column)}
`;

// A sign-in account (`u`) with its employee's names.
const accountColumns = `
  CAST(u.\`fs_id\` AS CHAR) AS fsId,
  u.\`userInv\` AS userName,
  e.nameTh, e.nameEn
`;
const accountJoin = `
  FROM \`db_tbh_user\` u
  ${employeeNameJoin("u.`fs_id`")}
`;

/** The name in the page's language, else the other one, else `fallback`. */
const nameOf = (
  { nameTh, nameEn }: NameColumns,
  language: LanguageMode,
  fallback: string,
) => (language === "en" ? nameEn || nameTh : nameTh || nameEn) || fallback;

const toAccount = (row: AccountRow, language: LanguageMode) => ({
  fsId: String(row.fsId),
  userName: row.userName,
  name: nameOf(row, language, row.userName),
});

const isoTime = (value: Date | string | null) =>
  value === null ? null : new Date(value).toISOString();

/** Who has which role, and changes to it (super admins only; see the page). */
export class RoleService {
  /**
   * The role of the employee `fsId`. Fails closed: when the table cannot be
   * read, everyone not in SUPER_ADMIN_IDS is a user.
   */
  async roleOf(fsId: string): Promise<Role> {
    if (envSuperAdminIds().includes(fsId)) return "superAdmin";
    const cached = cache.get(fsId);

    if (cached && cached.expiresAt > Date.now()) return cached.role;
    let role: Role = "user";

    try {
      const [rows] = await dbPool.query<RoleRow[]>(
        `SELECT \`role\` FROM \`${userRoleTableName}\` WHERE \`fs_id\` = ? LIMIT 1`,
        [fsId],
      );

      role = toRole(rows[0]?.role);
    } catch (error) {
      if (isMissingTable(error)) {
        if (!warnedMissingTable) {
          warnedMissingTable = true;
          console.error(
            `${userRoleTableName} is missing; run db/tb_user_roles.sql. Everyone but SUPER_ADMIN_IDS is a user until then.`,
          );
        }
      } else {
        console.error("reading a user's role failed", error);

        // Not cached, so the next request tries again.
        return "user";
      }
    }
    cache.set(fsId, { role, expiresAt: Date.now() + cacheMs });

    return role;
  }

  /** Everyone above user: SUPER_ADMIN_IDS first, then the table, by name. */
  async list(language: LanguageMode): Promise<RoleAssignmentModel[]> {
    const envIds = envSuperAdminIds();
    const [[rows], [envRows]] = await Promise.all([
      dbPool.query<AssignmentRow[]>(
        `
          SELECT r.\`fs_id\` AS fsId, r.\`role\`, r.\`updated_by\` AS updatedBy,
            r.\`updated_at\` AS updatedAt, u.\`userInv\` AS userName,
            e.nameTh, e.nameEn
          FROM \`${userRoleTableName}\` r
          LEFT JOIN \`db_tbh_user\` u
            ON ${fsIdNumber("u.`fs_id`")} = ${fsIdNumber("r.`fs_id`")}
          ${employeeNameJoin("r.`fs_id`")}
        `,
      ),
      envIds.length
        ? dbPool.query<AccountRow[]>(
            `SELECT ${accountColumns} ${accountJoin}
             WHERE CAST(u.\`fs_id\` AS CHAR) IN (?)`,
            [envIds],
          )
        : Promise.resolve([[] as AccountRow[]] as const),
    ]);
    const fromEnv = envIds.map((fsId): RoleAssignmentModel => {
      const account = envRows.find((row) => String(row.fsId) === fsId);

      return {
        fsId,
        userName: account?.userName ?? "",
        name: account ? nameOf(account, language, account.userName) : fsId,
        role: "superAdmin",
        fromEnv: true,
        updatedBy: "",
        updatedAt: null,
      };
    });
    const fromTable = rows
      .filter((row) => !envIds.includes(row.fsId))
      .map(
        (row): RoleAssignmentModel => ({
          fsId: row.fsId,
          userName: row.userName ?? "",
          name: nameOf(row, language, row.userName || row.fsId),
          role: toRole(row.role),
          fromEnv: false,
          updatedBy: row.updatedBy,
          updatedAt: isoTime(row.updatedAt),
        }),
      )
      .sort(
        (a, b) =>
          (a.role === b.role ? 0 : a.role === "superAdmin" ? -1 : 1) ||
          a.name.localeCompare(b.name, "th"),
      );

    return [...fromEnv, ...fromTable];
  }

  /** Every sign-in account, by name, for the roles page's search. */
  async listAccounts(language: LanguageMode): Promise<RoleAccountModel[]> {
    const [rows] = await dbPool.query<AccountRow[]>(
      `SELECT ${accountColumns} ${accountJoin}
       WHERE u.\`fs_id\` IS NOT NULL AND u.\`userInv\` IS NOT NULL`,
    );

    return rows
      .map((row) => toAccount(row, language))
      .sort((a, b) => a.name.localeCompare(b.name, "th"));
  }

  /** The account of this employee id, or null. */
  async findAccount(
    fsId: string,
    language: LanguageMode,
  ): Promise<RoleAccountModel | null> {
    const [rows] = await dbPool.query<AccountRow[]>(
      `SELECT ${accountColumns} ${accountJoin}
       WHERE CAST(u.\`fs_id\` AS CHAR) = ?
       LIMIT 2`,
      [fsId],
    );

    // Two accounts on one employee id give no one a role.
    return rows.length === 1 ? toAccount(rows[0], language) : null;
  }

  /** Gives `fsId` `role` ("user" takes their role away). */
  async set(fsId: string, role: Role, actorFsId: string) {
    // Set in SUPER_ADMIN_IDS, where the page cannot change it.
    if (envSuperAdminIds().includes(fsId)) {
      throw new Error(`${fsId} is a super admin by SUPER_ADMIN_IDS`);
    }
    const stored = toStored(role);

    if (stored) {
      await dbPool.query(
        `
          INSERT INTO \`${userRoleTableName}\` (\`fs_id\`, \`role\`, \`updated_by\`)
          VALUES (?, ?, ?)
          ON DUPLICATE KEY UPDATE \`role\` = VALUES(\`role\`),
            \`updated_by\` = VALUES(\`updated_by\`)
        `,
        [fsId, stored, actorFsId],
      );
    } else {
      await dbPool.query(
        `DELETE FROM \`${userRoleTableName}\` WHERE \`fs_id\` = ?`,
        [fsId],
      );
    }
    cache.delete(fsId);
  }
}
