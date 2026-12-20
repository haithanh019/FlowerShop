// Shared guards for mapping read-only OData DTOs into immutable frontend models.
const GUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

export function isGuid(value) {
  return typeof value === "string" && GUID_PATTERN.test(value);
}

export function isDateTime(value) {
  return typeof value === "string" && Number.isFinite(Date.parse(value));
}

export function isNonBlankString(value) {
  return typeof value === "string" && value.trim() !== "";
}

export function isAmount(value) {
  return typeof value === "number" && Number.isFinite(value) && value >= 0;
}

export function mapODataCollection(payload, mapItem, entity) {
  if (
    !isRecord(payload) ||
    !Array.isArray(payload.value) ||
    !Number.isSafeInteger(payload["@odata.count"]) ||
    payload["@odata.count"] < 0
  ) {
    throw new TypeError(`Invalid ${entity} collection from the API`);
  }

  return Object.freeze({
    items: Object.freeze(payload.value.map(mapItem)),
    totalCount: payload["@odata.count"],
  });
}

// Wrap a public query so TanStack Query caches the mapped model, not the raw DTO.
export function withMappedQuery(options, mapper) {
  return {
    ...options,
    queryFn: async ({ signal }) => mapper(await options.queryFn({ signal })),
  };
}
