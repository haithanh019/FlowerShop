import { isGuid, isRecord, withMappedQuery } from "@/lib/odata/odata-dto";
import { publicQueryOptions } from "@/lib/query/public-query";

export function isHttpsUrl(value) {
  return typeof value === "string" && URL.canParse(value) && new URL(value).protocol === "https:";
}

// REST DTO (camelCase). The Backend already sorts by SortOrder, CreatedAt and Id.
export function mapProductImages(payload) {
  if (
    !Array.isArray(payload) ||
    !payload.every(
      (image) =>
        isRecord(image) &&
        isGuid(image.id) &&
        isHttpsUrl(image.imageUrl) &&
        typeof image.isPrimary === "boolean",
    )
  ) {
    throw new TypeError("Invalid product images from the API");
  }
  return Object.freeze(
    payload.map(({ id, imageUrl, isPrimary }) => Object.freeze({ id, url: imageUrl, isPrimary })),
  );
}

export function getProductImagesQueryOptions(productId) {
  return withMappedQuery(
    publicQueryOptions("products.images", { params: { productId } }),
    mapProductImages,
  );
}
