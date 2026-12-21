import { isAllowedAuthOrigin, readAuthJson, readUpload } from "@/lib/auth/auth-request";
import { readSessionCookie, readSessionHints, sessionCookieName } from "@/lib/auth/session-reader";
import { bffBackendFailure, bffException, bffFailure, bffJson } from "./bff-response";
import { getEndpoint } from "./endpoints";
import {
  ACCOUNT_HEADER,
  buildQuery,
  parsePrivateBffSegments,
  UPLOAD_TIMEOUT_MS,
} from "./request-path";

// A product description may hold 4000 characters; an upload has the same limit as in the Backend.
const MAX_JSON_BYTES = 32 * 1024;
const MAX_UPLOAD_BYTES = 6 * 1024 * 1024;
const OPTIONS = Object.freeze({ vary: "Cookie" });
const failure = (code, status) => bffFailure(code, status, OPTIONS);

// Reads may omit Origin, as browsers do; writes must always prove the same origin.
export function isTrustedRequest(request, configuredOrigin) {
  if (request.method !== "GET" || request.headers.has("origin")) {
    return isAllowedAuthOrigin(request, configuredOrigin);
  }
  const site = request.headers.get("sec-fetch-site");
  return !site || site === "same-origin";
}

// The Backend validates the token, the role and the ownership of every record. The checks here
// only avoid pointless calls and stop a page opened by one account from acting for another.
export async function handlePrivateBff(request, segments, getClient, configuredOrigin) {
  let route;
  let query;
  try {
    route = parsePrivateBffSegments(segments);
    if (!route) return failure("ENDPOINT_NOT_AVAILABLE", 404);
    query = new URL(request.url).searchParams;
    buildQuery(route.key, query);
  } catch {
    return failure("INVALID_API_REQUEST", 400);
  }
  const endpoint = getEndpoint(route.key);
  if (request.method !== endpoint.method) return failure("METHOD_NOT_ALLOWED", 405);
  if (!isTrustedRequest(request, configuredOrigin)) return failure("AUTH_ORIGIN_REJECTED", 403);

  const token = readSessionCookie(
    request.headers.get("cookie"),
    sessionCookieName(request, configuredOrigin),
  );
  const session = readSessionHints(token);
  if (!session) return failure("SESSION_REQUIRED", 401);
  if (request.headers.get(ACCOUNT_HEADER) !== session.userId) {
    return failure("ACCOUNT_CHANGED", 409);
  }
  if (session.role !== endpoint.role) return failure("ACCESS_DENIED", 403);

  let body;
  const isUpload = endpoint.request === "multipart:file";
  if (endpoint.request !== null) {
    const input = isUpload
      ? await readUpload(request, MAX_UPLOAD_BYTES)
      : await readAuthJson(request, MAX_JSON_BYTES);
    if (input.status) return failure(input.code, input.status);
    if (!input.data || typeof input.data !== "object" || Array.isArray(input.data)) {
      return failure("INVALID_API_REQUEST", 400);
    }
    body = input.data;
  }

  try {
    const result = await getClient(isUpload ? { timeoutMs: UPLOAD_TIMEOUT_MS } : undefined).request(
      route.key,
      {
        params: route.params,
        query,
        body,
        accessToken: token,
        signal: request.signal,
      },
    );
    if (result.status === 401) return failure("SESSION_REQUIRED", 401);
    if (result.status >= 400) return bffBackendFailure(result, OPTIONS);
    return bffJson(result.data, result.status, OPTIONS);
  } catch (error) {
    return bffException(error, OPTIONS);
  }
}
