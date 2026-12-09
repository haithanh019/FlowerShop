import contract from "./api-contract.json";

// Canonical GUID form used by the API route placeholders.
const GUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const API_ENDPOINTS = Object.freeze(
  Object.fromEntries(
    Object.entries(contract).map(([key, endpoint]) => [
      key,
      Object.freeze({
        ...endpoint,
        success: Object.freeze(endpoint.success),
        query: Object.freeze(endpoint.query),
      }),
    ]),
  ),
);

export function getEndpoint(key) {
  if (typeof key !== "string" || !Object.hasOwn(API_ENDPOINTS, key)) {
    throw new Error(`Unknown API endpoint: ${String(key)}`);
  }

  return API_ENDPOINTS[key];
}

export function buildEndpointPath(key, params = {}) {
  const { path } = getEndpoint(key);
  const placeholders = [...path.matchAll(/\{(\w+)\}/g)].map((match) => match[1]);

  if (!params || typeof params !== "object" || Array.isArray(params)) {
    throw new Error("Route parameters must be an object");
  }

  for (const name of Object.keys(params)) {
    if (!placeholders.includes(name)) {
      throw new Error(`Unexpected route parameter: ${name}`);
    }
  }

  return path.replace(/\{(\w+)\}/g, (_, name) => {
    const value = Object.hasOwn(params, name) ? params[name] : undefined;

    if (typeof value !== "string" || value.length !== 36 || !GUID_PATTERN.test(value)) {
      throw new Error(`Invalid or missing GUID route parameter: ${name}`);
    }

    return value;
  });
}
