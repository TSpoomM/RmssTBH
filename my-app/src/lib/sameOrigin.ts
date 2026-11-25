/**
 * Whether a request comes from a page of this site. Browsers always send
 * Origin with a cross-site POST, so another site cannot post here on behalf
 * of someone who has this app open (server actions check the same). A
 * request without Origin is not from another site's page.
 */
export const isSameOrigin = (request: Request) => {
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
