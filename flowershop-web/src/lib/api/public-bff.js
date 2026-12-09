import { buildEndpointPath, getEndpoint } from "./endpoints";
import { buildPublicBffPath, buildQuery, parsePublicBffSegments } from "./request-path";
import { TransportError } from "./fetch-json";
import { normalizeBackendFailure } from "./api-error";

function json(data, status, retryAfter = null) {
  const headers = new Headers({ "Cache-Control": "no-store" });
  if (retryAfter && /^\d{1,9}$/.test(retryAfter)) headers.set("Retry-After", retryAfter);
  if (status === 204) return new Response(null, { status, headers });
  return Response.json(data, { status, headers });
}

function failure(code, status, retryAfter) {
  return json({ status, code }, status, retryAfter);
}

function rewriteNextLink(data, origin, key, params) {
  if (
    getEndpoint(key).protocol !== "OData" ||
    !data ||
    typeof data !== "object" ||
    Array.isArray(data)
  )
    return data;
  const result = { ...data };
  delete result["@odata.context"];
  if (!Object.hasOwn(result, "@odata.nextLink")) return result;
  const link = result["@odata.nextLink"];
  if (typeof link !== "string") throw new TransportError("INVALID_NEXT_LINK");
  const expectedPath = buildEndpointPath(key, params);
  try {
    const next = new URL(link, new URL(expectedPath, origin));
    if (
      next.origin !== origin ||
      next.pathname !== expectedPath ||
      next.username ||
      next.password ||
      next.hash
    ) {
      throw new Error("Invalid continuation");
    }
    return { ...result, "@odata.nextLink": buildPublicBffPath(key, params, next.searchParams) };
  } catch {
    throw new TransportError("INVALID_NEXT_LINK");
  }
}

export async function handlePublicBff(request, segments, getClient) {
  if (request.method !== "GET") return failure("METHOD_NOT_ALLOWED", 405);
  let route;
  let query;
  try {
    route = parsePublicBffSegments(segments);
    if (!route) return failure("ENDPOINT_NOT_AVAILABLE", 404);
    query = new URL(request.url).searchParams;
    buildQuery(route.key, query);
  } catch {
    return failure("INVALID_API_REQUEST", 400);
  }

  try {
    const client = getClient();
    const result = await client.request(route.key, {
      params: route.params,
      query,
      signal: request.signal,
    });
    if (result.status >= 500) return failure("BACKEND_UNAVAILABLE", 502);
    if (result.status >= 400)
      return json(normalizeBackendFailure(result), result.status, result.retryAfter);
    return json(
      rewriteNextLink(result.data, client.origin, route.key, route.params),
      result.status,
    );
  } catch (error) {
    if (error instanceof TransportError) {
      return failure(error.code, error.code === "REQUEST_TIMEOUT" ? 504 : 502);
    }
    return failure("BFF_UNAVAILABLE", 503);
  }
}
