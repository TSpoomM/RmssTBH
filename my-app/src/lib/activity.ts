import type { ActivityAction } from "@/src/core/models/activity";
import type { SessionUser } from "@/src/lib/auth/token";

import { headers } from "next/headers";

import {
  ActivityLogService,
  type ActivityRecord,
} from "@/src/core/services/activity/log";
import { getSession } from "@/src/lib/auth/session";

/*
 * Writing to the activity log from the server: server actions and route
 * handlers. A log that cannot be written never fails the work it logs.
 */

/** Who is asking, and from where: read while the request is still open. */
export type ActivityContext = {
  user: Pick<SessionUser, "fsId" | "name"> | null;
  ip: string;
  /** The page the request came from, with its query string. */
  path: string;
};

// How many reverse proxies stand in front of the server (TRUSTED_PROXY_HOPS,
// default 1). Each appends the address it was reached from to
// X-Forwarded-For, so the client is that many entries from the right;
// anything further left is whatever the client sent, and may be made up.
const trustedProxyHops = () => {
  const hops = Number(process.env.TRUSTED_PROXY_HOPS ?? 1);

  return Number.isInteger(hops) && hops >= 1 ? hops : 1;
};

/**
 * The client's address, as the nearest trusted proxy passes it on: never
 * the leftmost X-Forwarded-For entry, which the client can set itself.
 */
export const requestIp = (headerList: Headers) => {
  const chain = (headerList.get("x-forwarded-for") ?? "")
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean);

  if (chain.length) {
    return chain[Math.max(chain.length - trustedProxyHops(), 0)];
  }

  return (headerList.get("x-real-ip") ?? "").trim();
};

const refererPath = (headerList: Headers) => {
  try {
    const url = new URL(headerList.get("referer") ?? "");

    return `${url.pathname}${url.search}`;
  } catch {
    return "";
  }
};

/**
 * The request's user, address and page. `user` replaces the session's, for
 * a request that signs someone in or out.
 */
export const readActivityContext = async (
  user?: ActivityContext["user"],
): Promise<ActivityContext> => {
  const headerList = await headers();

  return {
    user: user === undefined ? await getSession() : user,
    ip: requestIp(headerList),
    path: refererPath(headerList),
  };
};

type ActivityFields = Pick<ActivityRecord, "target" | "detail" | "path">;

/** Logs `action` for a context read earlier (see readActivityContext). */
export const writeActivity = async (
  context: ActivityContext,
  action: ActivityAction,
  fields: ActivityFields = {},
) => {
  try {
    await new ActivityLogService().record([
      {
        user: context.user,
        action,
        ip: context.ip,
        ...fields,
        path: fields.path ?? context.path,
      },
    ]);
  } catch (error) {
    console.error(`logging ${action} failed`, error);
  }
};

/** Logs `action` by the signed-in user (or `user`), on the page asking. */
export const logActivity = async (
  action: ActivityAction,
  fields: ActivityFields = {},
  user?: ActivityContext["user"],
) => {
  try {
    await writeActivity(await readActivityContext(user), action, fields);
  } catch (error) {
    console.error(`logging ${action} failed`, error);
  }
};
