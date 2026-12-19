import { ApiError } from "@/lib/api/api-error";
import { isAllowedAuthOrigin } from "./auth-request";
import { readSessionCookie, sessionCookieName } from "./session-reader";
import { verifySession } from "./session-verifier";

function json(data, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "no-store", Vary: "Cookie" } });
}

export async function handleSession(request, getClient, configuredOrigin) {
  if (request.method !== "GET") return json({ status: 405, code: "METHOD_NOT_ALLOWED" }, 405);
  if (new URL(request.url).search) return json({ status: 400, code: "INVALID_API_REQUEST" }, 400);
  const site = request.headers.get("sec-fetch-site");
  if (site && site !== "same-origin" && site !== "none") {
    return json({ status: 403, code: "AUTH_ORIGIN_REJECTED" }, 403);
  }
  // GET normally has no Origin header. Reject an explicitly foreign origin even
  // when Fetch Metadata is absent (older clients and intermediaries).
  if (request.headers.has("origin") && !isAllowedAuthOrigin(request, configuredOrigin)) {
    return json({ status: 403, code: "AUTH_ORIGIN_REJECTED" }, 403);
  }
  const name = sessionCookieName(request, configuredOrigin);
  if (!name) return json({ status: 503, code: "BFF_UNAVAILABLE" }, 503);
  const token = readSessionCookie(request.headers.get("cookie"), name);
  try {
    const session = await verifySession(token, getClient, { signal: request.signal });
    if (!session) return json({ authenticated: false });
    return json({
      authenticated: true,
      accountId: session.userId,
      role: session.role,
      expiresAtUtc: session.expiresAtUtc,
    });
  } catch (error) {
    if (error instanceof ApiError && [502, 503, 504].includes(error.status)) {
      return json({ status: error.status, code: error.code }, error.status);
    }
    return json({ status: 503, code: "BFF_UNAVAILABLE" }, 503);
  }
}
