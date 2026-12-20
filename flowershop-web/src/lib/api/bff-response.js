import { TransportError } from "./fetch-json";
import { normalizeBackendFailure } from "./api-error";

export function bffJson(data, status, { retryAfter = null, vary } = {}) {
  const headers = new Headers({ "Cache-Control": "no-store" });
  if (vary) headers.set("Vary", vary);
  if (retryAfter && /^\d{1,9}$/.test(retryAfter)) headers.set("Retry-After", retryAfter);
  if (status === 204) return new Response(null, { status, headers });
  return Response.json(data, { status, headers });
}

export function bffFailure(code, status, options) {
  return bffJson({ status, code }, status, options);
}

// Only safe codes and field names leave the BFF, never the Backend body.
export function bffBackendFailure(result, options) {
  if (result.status >= 500) return bffFailure("BACKEND_UNAVAILABLE", 502, options);
  return bffJson(normalizeBackendFailure(result), result.status, {
    ...options,
    retryAfter: result.retryAfter,
  });
}

export function bffException(error, options) {
  if (error instanceof TransportError) {
    return bffFailure(error.code, error.code === "REQUEST_TIMEOUT" ? 504 : 502, options);
  }
  return bffFailure("BFF_UNAVAILABLE", 503, options);
}
