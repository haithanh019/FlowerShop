import { ApiError } from "@/lib/api/api-error";
import { isKnownBffCode } from "@/lib/api/error-codes";
import { isAllowedAuthOrigin, readAuthJson } from "@/lib/auth/auth-request";
import { getClientAddress } from "@/lib/auth/client-address";
import { createSessionCookie } from "@/lib/auth/session-cookie";
import { loginSchema } from "./auth.schema";

const fields = ["email", "password"];

function failure(status, code, invalidFields = [], retryAfter) {
  const headers = new Headers({ "Cache-Control": "no-store" });
  if (
    status === 429 &&
    Number.isInteger(retryAfter) &&
    retryAfter >= 0 &&
    retryAfter <= 999999999
  ) {
    headers.set("Retry-After", String(retryAfter));
  }
  const safe = fields.filter((field) => invalidFields.includes(field));
  return Response.json(
    { status, code, ...(safe.length ? { fields: safe } : {}) },
    { status, headers },
  );
}

export async function handleLogin(request, getService, configuredOrigin) {
  if (request.method !== "POST") return failure(405, "METHOD_NOT_ALLOWED");
  if (!isAllowedAuthOrigin(request, configuredOrigin)) return failure(403, "AUTH_ORIGIN_REJECTED");
  const body = await readAuthJson(request);
  if (body.status) return failure(body.status, body.code);
  const parsed = loginSchema.safeParse(body.data);
  if (!parsed.success) {
    return failure(
      400,
      "VALIDATION_FAILED",
      parsed.error.issues.map((issue) => issue.path[0]),
    );
  }
  try {
    const session = await getService().login(parsed.data, {
      signal: request.signal,
      clientAddress: getClientAddress(request),
    });
    const cookie = createSessionCookie(session, request.headers.get("origin"));
    return Response.json(
      { authenticated: true },
      { status: 200, headers: { "Cache-Control": "no-store", "Set-Cookie": cookie } },
    );
  } catch (error) {
    if (!(error instanceof ApiError)) return failure(503, "BFF_UNAVAILABLE");
    if (error.kind === "transport") {
      const status = error.code === "REQUEST_TIMEOUT" ? 504 : 502;
      return failure(
        status,
        isKnownBffCode(error.code, status) ? error.code : "BACKEND_UNAVAILABLE",
      );
    }
    if (![400, 401, 429].includes(error.status)) return failure(502, "BACKEND_UNAVAILABLE");
    const code =
      error.status === 401
        ? "INVALID_CREDENTIALS"
        : isKnownBffCode(error.code, error.status)
          ? error.code
          : "BACKEND_REQUEST_FAILED";
    return failure(
      error.status,
      code,
      code === "VALIDATION_FAILED" ? Object.keys(error.fieldErrors) : [],
      error.retryAfter,
    );
  }
}
