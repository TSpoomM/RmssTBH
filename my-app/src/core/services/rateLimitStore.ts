import type { ResultSetHeader, RowDataPacket } from "mysql2";

import { dbPool } from "@/src/lib/db";
import {
  rateLimits,
  takeRateLimit,
  type RateLimitBucket,
  type RateLimitResult,
} from "@/src/lib/rateLimit";

/*
 * The rate limits counted in the database (`tb_rate_limits`), so every
 * server of the app shares one count per user. Until the table exists, or
 * when it cannot be reached, each server counts on its own in memory
 * (rateLimit.ts): a limit still holds, per server.
 */

export const rateLimitTableName = "tb_rate_limits";

type CountRow = RowDataPacket & { windowStart: number };

const isMissingTable = (error: unknown) =>
  typeof error === "object" &&
  error !== null &&
  "code" in error &&
  error.code === "ER_NO_SUCH_TABLE";

let warnedMissingTable = false;

// Old windows are deleted now and then (about one call in this many), so
// the table holds only the last hour.
const cleanupEvery = 200;
const keepMs = 60 * 60 * 1000;

/** Counts one call by `user` to `bucket`, shared by every server. */
export const takeSharedRateLimit = async (
  bucket: RateLimitBucket,
  user: string,
  now = Date.now(),
): Promise<RateLimitResult> => {
  const { limit, windowMs } = rateLimits[bucket];
  const key = `${bucket}:${user}`.slice(0, 100);
  const expired = now - windowMs;

  try {
    // One statement, so two servers counting at once both count. MySQL sets
    // the columns left to right: `count` still sees the old window. The new
    // count comes back as the statement's insert id (LAST_INSERT_ID(expr));
    // a first call, which inserts, has none and is count 1.
    const [result] = await dbPool.query<ResultSetHeader>(
      `
        INSERT INTO \`${rateLimitTableName}\` (\`bucket_key\`, \`window_start\`, \`count\`)
        VALUES (?, ?, 1)
        ON DUPLICATE KEY UPDATE
          \`count\` = LAST_INSERT_ID(IF(\`window_start\` <= ?, 1, \`count\` + 1)),
          \`window_start\` = IF(\`window_start\` <= ?, VALUES(\`window_start\`), \`window_start\`)
      `,
      [key, now, expired, expired],
    );
    const count = Number(result.insertId) || 1;

    if (Math.random() * cleanupEvery < 1) {
      void dbPool
        .query(
          `DELETE FROM \`${rateLimitTableName}\` WHERE \`window_start\` < ?`,
          [now - keepMs],
        )
        .catch(() => {});
    }
    if (count <= limit) return { ok: true };
    // Over the limit (rare): when the window started, to say how long to
    // wait.
    const [[row]] = await dbPool.query<CountRow[]>(
      `SELECT \`window_start\` AS windowStart
       FROM \`${rateLimitTableName}\` WHERE \`bucket_key\` = ?`,
      [key],
    );

    return {
      ok: false,
      retryAfter: Math.max(
        1,
        Math.ceil((Number(row?.windowStart ?? now) + windowMs - now) / 1000),
      ),
    };
  } catch (error) {
    if (isMissingTable(error)) {
      if (!warnedMissingTable) {
        warnedMissingTable = true;
        console.error(
          `${rateLimitTableName} is missing; create it as the README says (Database). Each server counts on its own until then.`,
        );
      }
    } else {
      console.error("counting a rate limit in the database failed", error);
    }

    return takeRateLimit(bucket, user, now);
  }
};
