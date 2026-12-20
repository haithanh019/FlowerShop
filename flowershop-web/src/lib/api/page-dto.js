import { isRecord } from "@/lib/odata/odata-dto";

export const isCount = (value) => Number.isSafeInteger(value) && value >= 0;

// Every REST list of the Backend answers with { items, page, pageSize, totalCount, totalPages }.
export function mapPage(value, mapItem) {
  if (!isRecord(value) || !Array.isArray(value.items) || !isCount(value.totalPages)) {
    throw new TypeError("Invalid list from the API");
  }
  return Object.freeze({
    items: Object.freeze(value.items.map((item) => mapItem(item))),
    totalPages: value.totalPages,
  });
}
