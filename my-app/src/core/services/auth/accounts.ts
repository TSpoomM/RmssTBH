import type { RowDataPacket } from "mysql2";
import type { SessionUser } from "@/src/lib/auth/token";

import { createHash, timingSafeEqual } from "node:crypto";

import {
  employeeEmailJoin,
  employeeNameJoin,
  nameOf,
} from "@/src/core/services/auth/employees";
import { dbPool } from "@/src/lib/db";

type AccountRow = RowDataPacket & {
  fsId: number;
  userName: string;
  passwordHash: string | null;
  nameTh: string | null;
  nameEn: string | null;
  email: string | null;
};

// `passwordInv` holds the SHA-1 of the password, in hex.
const sha1 = (value: string) =>
  createHash("sha1").update(value, "utf8").digest("hex");

const sameHash = (stored: string, given: string) => {
  const a = new TextEncoder().encode(stored.trim().toLowerCase());
  const b = new TextEncoder().encode(given);

  return a.length === b.length && timingSafeEqual(a, b);
};

/**
 * The company's accounts: `db_tbh_user` holds the sign-in (`userInv`,
 * `passwordInv`) and the employee id (`fs_id`); the employee's names and
 * email come by that id (see employees.ts).
 */
export class AccountService {
  /** The user with this username and password, or null. */
  async verify(
    username: string,
    password: string,
  ): Promise<SessionUser | null> {
    const [rows] = await dbPool.query<AccountRow[]>(
      `
        SELECT
          u.\`fs_id\` AS fsId,
          u.\`userInv\` AS userName,
          u.\`passwordInv\` AS passwordHash,
          e.nameTh, e.nameEn, m.email
        FROM \`db_tbh_user\` u
        ${employeeNameJoin("u.`fs_id`")}
        ${employeeEmailJoin("u.`fs_id`")}
        WHERE u.\`userInv\` = ?
        LIMIT 2
      `,
      [username],
    );
    // Hashed either way, so a wrong username takes as long as a wrong
    // password.
    const given = sha1(password);
    const [account] = rows;

    // An unknown or ambiguous username, or no employee id, signs no one in.
    if (rows.length !== 1 || !account?.passwordHash || !account.fsId) {
      return null;
    }
    if (!sameHash(account.passwordHash, given)) return null;

    // Both names, so every page names them in its own language.
    return {
      fsId: String(account.fsId),
      name: nameOf(account, "th", account.userName),
      nameEn: nameOf(account, "en", account.userName),
      email: account.email ?? "",
    };
  }
}
