import type { ActivityRecord } from "@/src/core/services/activity/log";

import { ActivityLogService } from "@/src/core/services/activity/log";
import { requestIp } from "@/src/lib/activity";
import { getSession } from "@/src/lib/auth/session";

export const runtime = "nodejs";

// A browser sends what was seen and clicked every few seconds, in batches.
const maxEvents = 50;
// How long ago an event may say it happened: a batch sent late, as a tab
// closes, is still placed when it happened; anything older is now.
const maxAgeMs = 10 * 60 * 1000;

type ClientEvent = {
  type?: unknown;
  path?: unknown;
  label?: unknown;
  kind?: unknown;
  href?: unknown;
  age?: unknown;
};

const text = (value: unknown) => (typeof value === "string" ? value : "");

// Only from a page of this site, so another site cannot write to the log
// on behalf of someone who has this app open.
const isSameOrigin = (request: Request) => {
  const origin = request.headers.get("origin");
  const host =
    request.headers.get("x-forwarded-host") ?? request.headers.get("host");

  if (!origin) return true;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
};

/**
 * Pages opened and things clicked, from the browser (see
 * components/layout/activityTracker): `{ events: [{ type: "view" | "click",
 * path, label?, kind?, href?, age? }] }`.
 */
export async function POST(request: Request) {
  if (!isSameOrigin(request)) {
    return Response.json({ error: "Forbidden" }, { status: 403 });
  }
  const user = await getSession();

  if (!user) return Response.json({ error: "Not signed in" }, { status: 401 });
  let events: ClientEvent[];

  try {
    const body = JSON.parse(await request.text()) as { events?: unknown };

    events = Array.isArray(body.events) ? body.events.slice(0, maxEvents) : [];
  } catch {
    return Response.json({ error: "Bad request" }, { status: 400 });
  }
  const now = Date.now();
  const ip = requestIp(request.headers);
  const records = events.flatMap((event): ActivityRecord[] => {
    const path = text(event.path);
    const age = Number(event.age);
    const at = new Date(
      now - (Number.isFinite(age) ? Math.min(Math.max(age, 0), maxAgeMs) : 0),
    );

    if (!path.startsWith("/")) return [];
    if (event.type === "view") {
      return [{ user, action: "page.view", path, ip, at }];
    }
    if (event.type === "click") {
      const label = text(event.label);

      if (!label) return [];

      return [
        {
          user,
          action: "ui.click",
          path,
          target: label,
          detail: [text(event.kind), text(event.href)]
            .filter(Boolean)
            .join(" "),
          ip,
          at,
        },
      ];
    }

    return [];
  });

  try {
    await new ActivityLogService().record(records);
  } catch (error) {
    console.error("writing the activity log failed", error);

    return Response.json({ error: "Failed" }, { status: 500 });
  }

  return new Response(null, { status: 204 });
}
