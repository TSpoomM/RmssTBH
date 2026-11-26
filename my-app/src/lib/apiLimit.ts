import { getSession } from "@/src/lib/auth/session";
import { takeSharedRateLimit } from "@/src/core/services/rateLimitStore";
import { tooManyRequests, type RateLimitBucket } from "@/src/lib/rateLimit";

/**
 * Counts a call to an API by the signed-in user against `bucket`'s limit
 * (see rateLimit.ts), shared by every server. The answer to send instead
 * when there is no user or the user is over the limit; null when the call
 * may go on.
 */
export const limitCaller = async (
  bucket: RateLimitBucket,
): Promise<Response | null> => {
  const user = await getSession();

  if (!user) return Response.json({ error: "Not signed in" }, { status: 401 });
  const result = await takeSharedRateLimit(bucket, user.fsId);

  return result.ok ? null : tooManyRequests(result.retryAfter);
};
