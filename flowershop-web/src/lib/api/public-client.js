import { buildPublicBffPath } from "./request-path";
import { fetchJson, TransportError } from "./fetch-json";
import { createApiErrorFromBff, createApiErrorFromTransport } from "./api-error";

// Browser-only use: the browser talks to the same-origin BFF, not ASP.NET directly.
// The successful result stays unchanged; HTTP and transport failures throw ApiError.
export async function requestPublicApi(key, { params, query, signal } = {}, transportOptions) {
  const path = buildPublicBffPath(key, params, query);
  let result;
  try {
    result = await fetchJson(
      path,
      { method: "GET", headers: { Accept: "application/json" }, signal, credentials: "omit" },
      transportOptions,
    );
  } catch (error) {
    if (error instanceof TransportError) throw createApiErrorFromTransport(error);
    throw error;
  }
  if (result.status >= 400) throw createApiErrorFromBff(result);
  return result;
}
