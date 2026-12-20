// Page number from the URL. Anything unusable means the first page.
export function parsePage(value) {
  return typeof value === "string" && /^[1-9]\d{0,5}$/.test(value) ? Number(value) : 1;
}

// Display metadata only. Endpoint-specific limits remain in the API/query layer.
export function getPagination({ page = 1, pageSize = 20, totalCount = null } = {}) {
  if (!Number.isSafeInteger(page) || page < 1 || !Number.isSafeInteger(pageSize) || pageSize < 1) {
    throw new TypeError("Page and pageSize must be positive safe integers");
  }
  if (totalCount !== null && (!Number.isSafeInteger(totalCount) || totalCount < 0)) {
    throw new TypeError("totalCount must be a non-negative safe integer or null");
  }
  const totalPages = totalCount === null ? null : Math.ceil(totalCount / pageSize);
  return Object.freeze({
    page,
    pageSize,
    totalCount,
    totalPages,
    hasPrevious: page > 1,
    hasNext: totalPages === null ? null : page < totalPages,
  });
}
