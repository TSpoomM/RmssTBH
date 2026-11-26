/*
 * How often one user may call an API, so no one (or nothing in their
 * browser) floods the activity log or the database with heavy queries.
 * Counted per user in one-minute windows: in the database, shared by every
 * server (core/services/rateLimitStore.ts), else in this server's memory
 * (here). A request over its limit gets 429 Too Many Requests, with how many
 * seconds to wait in Retry-After.
 */

/** Each limited API, and how many calls a user may make per window. */
export const rateLimits = {
  // The activity tracker sends a batch every few seconds.
  activity: { limit: 120, windowMs: 60_000 },
  // The chart editor's preview, a moment after each change.
  preview: { limit: 120, windowMs: 60_000 },
  // Excel and raw data: heavy queries, rarely more than a few a minute.
  export: { limit: 10, windowMs: 60_000 },
} as const;

export type RateLimitBucket = keyof typeof rateLimits;

type Window = { start: number; count: number };

export type RateLimitResult = { ok: true } | { ok: false; retryAfter: number };

declare global {
  var rateLimitStore: Map<string, Window> | undefined;
}

const store = (globalThis.rateLimitStore ??= new Map<string, Window>());

// Windows long over are dropped once there are this many, so the map
// stays small however many users come and go.
const pruneAt = 10_000;

const prune = (now: number) => {
  for (const [key, window] of store) {
    const { windowMs } = rateLimits[key.split(":")[0] as RateLimitBucket];

    if (now - window.start >= windowMs) store.delete(key);
  }
};

/**
 * Counts one call by `user` to `bucket`. `ok` when it is within the limit;
 * otherwise `retryAfter` is how many seconds until the window starts again.
 */
export const takeRateLimit = (
  bucket: RateLimitBucket,
  user: string,
  now = Date.now(),
): RateLimitResult => {
  const { limit, windowMs } = rateLimits[bucket];
  const key = `${bucket}:${user}`;
  const window = store.get(key);

  if (!window || now - window.start >= windowMs) {
    if (store.size >= pruneAt) prune(now);
    store.set(key, { start: now, count: 1 });

    return { ok: true };
  }
  if (window.count < limit) {
    window.count += 1;

    return { ok: true };
  }

  return {
    ok: false,
    retryAfter: Math.ceil((window.start + windowMs - now) / 1000),
  };
};

/** The answer to a call over its limit. */
export const tooManyRequests = (retryAfter: number) =>
  Response.json(
    { error: "Too many requests" },
    { status: 429, headers: { "Retry-After": String(retryAfter) } },
  );

/** For tests: forgets every count. */
export const resetRateLimits = () => store.clear();
