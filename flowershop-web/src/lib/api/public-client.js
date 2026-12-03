import { buildPublicBffPath } from "./request-path";
import { fetchJson } from "./fetch-json";

// Browser-only use: the browser talks to the same-origin BFF, not ASP.NET directly.
export function requestPublicApi(key, { params, query, signal } = {}, transportOptions) {
  return fetchJson(
    buildPublicBffPath(key, params, query),
    { method: "GET", headers: { Accept: "application/json" }, signal, credentials: "omit" },
    transportOptions,
  );
}
