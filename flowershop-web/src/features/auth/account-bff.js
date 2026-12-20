import { ApiError } from "@/lib/api/api-error";
import { isKnownBffCode } from "@/lib/api/error-codes";
import { isAllowedAuthOrigin, readAuthJson } from "@/lib/auth/auth-request";
import { getClientAddress } from "@/lib/auth/client-address";

function json(data, status, retryAfter) {
  const headers = new Headers({ "Cache-Control": "no-store" });
  if (
    status === 429 &&
    Number.isInteger(retryAfter) &&
    retryAfter >= 0 &&
    retryAfter <= 999999999
  ) {
    headers.set("Retry-After", String(retryAfter));
  }
  return Response.json(data, { status, headers });
}

// One public account action without a session: registration, forgotten password, email codes.
// The answer is only a success flag. No user data, cookie or token crosses this boundary.
export async function handleAccountAction(
  request,
  { schema, run, flag = "done", successStatus = 200 },
  configuredOrigin,
) {
  function failure(status, code, invalidFields = [], retryAfter) {
    const safe = Object.keys(schema.shape).filter((field) => invalidFields.includes(field));
    return json({ status, code, ...(safe.length ? { fields: safe } : {}) }, status, retryAfter);
  }

  if (request.method !== "POST") return failure(405, "METHOD_NOT_ALLOWED");
  if (!isAllowedAuthOrigin(request, configuredOrigin)) return failure(403, "AUTH_ORIGIN_REJECTED");
  const body = await readAuthJson(request);
  if (body.status) return failure(body.status, body.code);
  const parsed = schema.safeParse(body.data);
  if (!parsed.success) {
    return failure(
      400,
      "VALIDATION_FAILED",
      parsed.error.issues.map((issue) => issue.path[0]),
    );
  }
  try {
    await run(parsed.data, {
      signal: request.signal,
      clientAddress: getClientAddress(request),
    });
    return json({ [flag]: true }, successStatus);
  } catch (error) {
    if (!(error instanceof ApiError)) return failure(503, "BFF_UNAVAILABLE");
    if (error.kind === "transport") {
      const status = error.code === "REQUEST_TIMEOUT" ? 504 : 502;
      return failure(
        status,
        isKnownBffCode(error.code, status) ? error.code : "BACKEND_UNAVAILABLE",
      );
    }
    if (![400, 409, 429].includes(error.status)) return failure(502, "BACKEND_UNAVAILABLE");
    const code = isKnownBffCode(error.code, error.status) ? error.code : "BACKEND_REQUEST_FAILED";
    return failure(
      error.status,
      code,
      code === "VALIDATION_FAILED" ? Object.keys(error.fieldErrors) : [],
      error.retryAfter,
    );
  }
}
