import { isGuid, isRecord, withMappedQuery } from "@/lib/odata/odata-dto";
import { publicQueryOptions } from "@/lib/query/public-query";
import { parseApiDateTime } from "@/utils/date-time";

export const REVIEW_PAGE_SIZE = 10;

const STAR_FIELDS = Object.freeze([
  [5, "fiveStarCount"],
  [4, "fourStarCount"],
  [3, "threeStarCount"],
  [2, "twoStarCount"],
  [1, "oneStarCount"],
]);

const isCount = (value) => Number.isSafeInteger(value) && value >= 0;
const isStar = (value) => Number.isInteger(value) && value >= 1 && value <= 5;

// REST DTO (camelCase). Buckets are counts and must add up to reviewCount.
export function mapReviewSummary(payload) {
  const average = payload?.averageRating;
  if (
    !isRecord(payload) ||
    !isCount(payload.reviewCount) ||
    !STAR_FIELDS.every(([, field]) => isCount(payload[field])) ||
    STAR_FIELDS.reduce((sum, [, field]) => sum + payload[field], 0) !== payload.reviewCount ||
    (payload.reviewCount === 0
      ? average !== null
      : !(typeof average === "number" && average >= 1 && average <= 5))
  ) {
    throw new TypeError("Invalid review summary from the API");
  }
  return Object.freeze({
    averageRating: average,
    reviewCount: payload.reviewCount,
    stars: Object.freeze(
      STAR_FIELDS.map(([star, field]) => Object.freeze({ star, count: payload[field] })),
    ),
  });
}

function mapReview(value) {
  const comment = value?.comment ?? null;
  if (
    !isRecord(value) ||
    !isGuid(value.reviewId) ||
    !isStar(value.rating) ||
    !(comment === null || typeof comment === "string")
  ) {
    throw new TypeError("Invalid review from the API");
  }
  const updatedAt = value.updatedAtUtc ?? null;
  parseApiDateTime(value.createdAtUtc);
  if (updatedAt !== null) parseApiDateTime(updatedAt);
  // reviewerLabel is a fixed generic label in the Backend; the UI shows its Vietnamese equivalent.
  return Object.freeze({
    id: value.reviewId,
    rating: value.rating,
    comment,
    createdAt: value.createdAtUtc,
    updatedAt,
  });
}

export function mapReviewPage(payload) {
  if (
    !isRecord(payload) ||
    !Array.isArray(payload.items) ||
    !isCount(payload.totalCount) ||
    !isCount(payload.totalPages)
  ) {
    throw new TypeError("Invalid review page from the API");
  }
  return Object.freeze({
    items: Object.freeze(payload.items.map(mapReview)),
    totalCount: payload.totalCount,
    totalPages: payload.totalPages,
  });
}

export function getReviewSummaryQueryOptions(productId) {
  return withMappedQuery(
    publicQueryOptions("products.reviewSummary", { params: { productId } }),
    mapReviewSummary,
  );
}

export function getProductReviewsQueryOptions(productId, { page = 1, rating = null } = {}) {
  if (!Number.isSafeInteger(page) || page < 1 || !(rating === null || isStar(rating))) {
    throw new TypeError("Unsupported review query option");
  }
  const query = { page, pageSize: REVIEW_PAGE_SIZE, ...(rating !== null && { rating }) };
  return withMappedQuery(
    publicQueryOptions("products.reviews", { params: { productId }, query }),
    mapReviewPage,
  );
}
