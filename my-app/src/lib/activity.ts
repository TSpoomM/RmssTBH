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

// How many reverse proxies stand in front of the app (TRUSTED_PROXY_HOPS,
// default 0: none, people reach the app directly).
const trustedProxyHops = () => {
  const hops = Number(process.env.TRUSTED_PROXY_HOPS ?? 0);

  return Number.isInteger(hops) && hops >= 0 ? hops : 0;
};

/** The address the request came from, as server.mjs read it off the socket. */
export const clientIpHeader = "x-rmss-client-ip";

/**
 * The client's address, which the client cannot make up. With no proxy,
 * the socket's (server.mjs). Behind proxies, each appends the address it
 * was reached from to X-Forwarded-For, so the client is that many entries
 * from the right; anything further left is whatever the client sent.
 */
export const requestIp = (headerList: Headers) => {
  const socket = (headerList.get(clientIpHeader) ?? "").trim();
  const hops = trustedProxyHops();

  if (hops === 0) return socket;
  const chain = (headerList.get("x-forwarded-for") ?? "")
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean);

  return chain.length >= hops ? chain[chain.length - hops] : socket;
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
