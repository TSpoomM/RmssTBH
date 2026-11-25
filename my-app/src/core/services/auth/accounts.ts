import type { RowDataPacket } from "mysql2";
import type { SessionUser } from "@/src/lib/auth/token";

import { createHash, timingSafeEqual } from "node:crypto";

import { dbPool } from "@/src/lib/db";

type AccountRow = RowDataPacket & {
  fsId: number;
  userName: string;
  passwordHash: string | null;
  name: string | null;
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
 * `passwordInv`) and the employee id (`fs_id`), and `tb_emp_email` the
 * employee's name and email by that id (`Code`).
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
          e.\`Appraisee Name\` AS name,
          e.\`Email\` AS email
        FROM \`db_tbh_user\` u
        LEFT JOIN \`tb_emp_email\` e ON e.\`Code\` = CAST(u.\`fs_id\` AS CHAR)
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

    return {
      fsId: String(account.fsId),
      name: account.name?.trim() || account.userName,
      email: account.email?.trim() ?? "",
    };
  }
}
