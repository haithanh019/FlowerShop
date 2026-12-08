import { isAllowedAuthOrigin, readAuthJson } from "@/lib/auth/auth-request";
import { expireSessionCookie } from "@/lib/auth/session-cookie";

function failure(status, code) {
  return Response.json({ status, code }, { status, headers: { "Cache-Control": "no-store" } });
}

export async function handleLogout(request, configuredOrigin) {
  if (request.method !== "POST") return failure(405, "METHOD_NOT_ALLOWED");
  if (!isAllowedAuthOrigin(request, configuredOrigin)) return failure(403, "AUTH_ORIGIN_REJECTED");
  const body = await readAuthJson(request);
  if (body.status) return failure(body.status, body.code);
  if (
    !body.data ||
    typeof body.data !== "object" ||
    Array.isArray(body.data) ||
    Object.keys(body.data).length !== 0
  ) {
    return failure(400, "INVALID_API_REQUEST");
  }
  // Idempotent browser logout, including missing, expired or malformed cookies.
  // The current backend has no token-revocation endpoint.
  return new Response(null, {
    status: 204,
    headers: {
      "Cache-Control": "no-store",
      "Set-Cookie": expireSessionCookie(request.headers.get("origin")),
    },
  });
}
