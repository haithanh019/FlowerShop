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

// A page shows up to 20 cards. Their requests wait for each other, so the Backend never gets a burst.
const MAX_PHOTO_REQUESTS = 3;
const waiting = [];
let running = 0;

async function takeTurn(task) {
  if (running < MAX_PHOTO_REQUESTS) running += 1;
  else await new Promise((resolve) => waiting.push(resolve));
  try {
    return await task();
  } finally {
    const next = waiting.shift();
    if (next) next();
    else running -= 1;
  }
}

// Shares its cache with the product page. Returns the address of the main image, if there is one.
export function getProductPhotoQueryOptions(productId) {
  const options = getProductImagesQueryOptions(productId);
  return {
    ...options,
    queryFn: (context) =>
      takeTurn(() => {
        context.signal.throwIfAborted();
        return options.queryFn(context);
      }),
    select: (images) => (images.find(({ isPrimary }) => isPrimary) ?? images[0])?.url,
    staleTime: 300_000,
  };
}
