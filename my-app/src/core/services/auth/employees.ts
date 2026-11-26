import type { RowDataPacket } from "mysql2";
import type { LanguageMode } from "@/src/lib/navigation";

import { dbPool } from "@/src/lib/db";

/*
 * Who an employee is, by their employee id (`fs_id`): their name in Thai and
 * English from `tb_employee_list` (`emp_name`, `emp_name_en`), and their
 * email from `tb_emp_email` (`Email`, by `Code`). Every page names people
 * from here, in the page's language.
 *
 * The tables keep the id as numbers or as text in different collations, and
 * text in two collations cannot be compared, so ids are joined as numbers.
 */

/** An id column (or expression) as a number, to join on. */
export const fsIdNumber = (column: string) => `CAST(${column} AS UNSIGNED)`;

/**
 * Joins the names of the employee whose id is `column`, as `alias`
 * (`alias.nameTh`, `alias.nameEn`); one row per id.
 */
export const employeeNameJoin = (column: string, alias = "e") => `
  LEFT JOIN (
    SELECT ${fsIdNumber("`fs_id`")} AS fsId,
      MIN(NULLIF(TRIM(\`emp_name\`), '')) AS nameTh,
      MIN(NULLIF(TRIM(\`emp_name_en\`), '')) AS nameEn
    FROM \`tb_employee_list\`
    GROUP BY ${fsIdNumber("`fs_id`")}
  ) ${alias} ON ${alias}.fsId = ${fsIdNumber(column)}
`;

/**
 * Joins the email of the employee whose id is `column`, as `alias`
 * (`alias.email`); one row per id.
 */
export const employeeEmailJoin = (column: string, alias = "m") => `
  LEFT JOIN (
    SELECT ${fsIdNumber("`Code`")} AS fsId,
      MIN(NULLIF(TRIM(\`Email\`), '')) AS email
    FROM \`tb_emp_email\`
    GROUP BY ${fsIdNumber("`Code`")}
  ) ${alias} ON ${alias}.fsId = ${fsIdNumber(column)}
`;

/**
 * The SQL of the name in `language` of the employee joined as `alias`, else
 * their name in the other language, else `fallback` (SQL too).
 */
export const employeeNameSql = (
  language: LanguageMode,
  fallback: string,
  alias = "e",
) =>
  language === "en"
    ? `COALESCE(${alias}.nameEn, ${alias}.nameTh, ${fallback})`
    : `COALESCE(${alias}.nameTh, ${alias}.nameEn, ${fallback})`;

export type EmployeeNames = { nameTh: string | null; nameEn: string | null };

/** The name in `language`, else the other one, else `fallback`. */
export const nameOf = (
  { nameTh, nameEn }: EmployeeNames,
  language: LanguageMode,
  fallback: string,
) => (language === "en" ? nameEn || nameTh : nameTh || nameEn) || fallback;

/** An employee's names and email as they are now. */
export type EmployeeProfile = EmployeeNames & { email: string | null };

declare global {
  var employeeProfileCache:
    | Map<string, { profile: EmployeeProfile | null; expiresAt: number }>
    | undefined;
}

// Read on every page, so each is kept a short while: a name changed in the
// tables shows within this long.
const profileCacheMs = 30_000;
const profileCache = (globalThis.employeeProfileCache ??= new Map());

/**
 * The employee `fsId`'s names and email now, or null when the tables have
 * none (or cannot be read: the signed-in user's own then stand).
 */
export const employeeProfile = async (
  fsId: string,
): Promise<EmployeeProfile | null> => {
  const cached = profileCache.get(fsId);

  if (cached && cached.expiresAt > Date.now()) return cached.profile;
  if (!/^\d+$/.test(fsId)) return null;
  try {
    const [rows] = await dbPool.query<(RowDataPacket & EmployeeProfile)[]>(
      `SELECT e.nameTh, e.nameEn, m.email
       FROM (SELECT ? AS fsId) who
       ${employeeNameJoin("who.fsId")}
       ${employeeEmailJoin("who.fsId")}`,
      [fsId],
    );
    const row = rows[0];
    const profile =
      row && (row.nameTh || row.nameEn || row.email)
        ? { nameTh: row.nameTh, nameEn: row.nameEn, email: row.email }
        : null;

    profileCache.set(fsId, {
      profile,
      expiresAt: Date.now() + profileCacheMs,
    });

    return profile;
  } catch (error) {
    console.error("reading an employee's names failed", error);

    return null;
  }
};

// The most employees a search names; more than a person reads.
const maxMatches = 500;

/**
 * The ids (`fs_id`) of the employees whose Thai or English name or email
 * holds `text`. The people tables are small, so a log can be searched by
 * these ids (an index) rather than by joining names into every row.
 */
export const employeeIdsMatching = async (text: string): Promise<string[]> => {
  const like = `%${text}%`;
  const [rows] = await dbPool.query<(RowDataPacket & { fsId: string })[]>(
    `
      SELECT CAST(\`fs_id\` AS CHAR) AS fsId FROM \`tb_employee_list\`
        WHERE \`emp_name\` LIKE ? OR \`emp_name_en\` LIKE ?
      UNION
      SELECT CAST(\`Code\` AS CHAR) FROM \`tb_emp_email\` WHERE \`Email\` LIKE ?
      LIMIT ${maxMatches}
    `,
    [like, like, like],
  );

  return rows.map((row) => row.fsId).filter((id) => /^\d+$/.test(id));
};
