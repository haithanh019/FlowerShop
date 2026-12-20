import { getEndpoint } from "./endpoints";
import { buildBackendUrl } from "./request-path";
import { fetchJson, TransportError } from "./fetch-json";

export function createBackendClient(origin, transportOptions = {}) {
  async function request(key, { params, query, body, accessToken, signal, clientAddress } = {}) {
    const endpoint = getEndpoint(key);
    const url = buildBackendUrl(origin, key, params, query);
    const headers = new Headers({ Accept: "application/json" });
    if (endpoint.role !== "Public") {
      if (typeof accessToken !== "string" || !accessToken || /\s/.test(accessToken)) {
        throw new Error("Protected endpoint requires a server-provided access token");
      }
      headers.set("Authorization", `Bearer ${accessToken}`);
    }

    if (clientAddress) headers.set("X-Forwarded-For", clientAddress);

    let payload;
    if (endpoint.request === null) {
      if (body !== undefined) throw new Error("Endpoint does not accept a request body");
    } else if (endpoint.request === "multipart:file") {
      if (!(body instanceof FormData) || !body.has("file")) {
        throw new Error("Multipart endpoint requires FormData with field file");
      }
      payload = body;
    } else {
      if (!body || typeof body !== "object" || Array.isArray(body) || body instanceof FormData) {
        throw new Error("Endpoint requires a JSON request object");
      }
      headers.set("Content-Type", "application/json");
      payload = JSON.stringify(body);
    }

    const result = await fetchJson(
      url,
      { method: endpoint.method, headers, body: payload, signal },
      transportOptions,
    );
    if (result.status >= 200 && result.status < 300 && !endpoint.success.includes(result.status)) {
      throw new TransportError("UNEXPECTED_SUCCESS_STATUS");
    }
    return result;
  }
  return Object.freeze({ origin, request });
}
