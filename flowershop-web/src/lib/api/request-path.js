import { buildEndpointPath, getEndpoint } from "./endpoints";

const PUBLIC_READ_KEYS = new Set([
  "products.list",
  "products.detail",
  "products.images",
  "products.reviews",
  "products.reviewSummary",
  "categories.list",
  "categories.detail",
]);

export function isPublicReadEndpoint(key) {
  if (!PUBLIC_READ_KEYS.has(key)) return false;
  const { role, method } = getEndpoint(key);
  return role === "Public" && method === "GET";
}

function routeNames(key) {
  return [...getEndpoint(key).path.matchAll(/\{(\w+)\}/g)].map((match) => match[1]);
}

export function buildQuery(key, query = {}) {
  const allowed = getEndpoint(key).query;
  if (!query || typeof query !== "object" || Array.isArray(query)) {
    throw new Error("Invalid query parameters");
  }
  const entries = query instanceof URLSearchParams ? query.entries() : Object.entries(query);
  const result = new URLSearchParams();

  for (const [name, value] of entries) {
    if (!allowed.includes(name) || result.has(name)) {
      throw new Error("Unsupported or duplicate query parameter");
    }
    if (
      !["string", "number", "boolean"].includes(typeof value) ||
      (typeof value === "number" && !Number.isFinite(value))
    ) {
      throw new Error("Invalid query value");
    }
    result.set(name, String(value));
  }

  if (result.toString().length > 4096) {
    throw new Error("Query is too long");
  }
  return result.toString();
}

export function buildBackendUrl(origin, key, params = {}, query = {}) {
  const url = new URL(buildEndpointPath(key, params), origin);
  url.search = buildQuery(key, query);
  return url;
}

export function buildPublicBffPath(key, params = {}, query = {}) {
  if (!isPublicReadEndpoint(key)) {
    throw new Error("Endpoint is not enabled in the public BFF");
  }
  buildEndpointPath(key, params);
  const segments = [key, ...routeNames(key).map((name) => params[name])];
  const search = buildQuery(key, query);
  return `/api/bff/${segments.join("/")}${search ? `?${search}` : ""}`;
}

export function parsePublicBffSegments(segments) {
  if (!Array.isArray(segments) || !isPublicReadEndpoint(segments[0])) {
    return null;
  }
  const [key, ...values] = segments;
  const names = routeNames(key);
  if (values.length !== names.length) {
    throw new Error("Invalid route parameters");
  }
  const params = Object.fromEntries(names.map((name, index) => [name, values[index]]));
  buildEndpointPath(key, params);
  return { key, params };
}
