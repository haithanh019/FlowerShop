import { REVIEW_STATUS } from "@/constants/enums";
import { REVIEW_PAGE_SIZE } from "@/features/reviews/review-service";
import { requestPrivateApi } from "@/lib/api/private-client";
import { isGuid, isNonBlankString, isRecord } from "@/lib/odata/odata-dto";
import { privateQueryKey } from "@/lib/query/private-cache";
import { parseApiDateTime } from "@/utils/date-time";

function mapPage(value, mapItem) {
  if (
    !isRecord(value) ||
    !Array.isArray(value.items) ||
    !Number.isSafeInteger(value.totalPages) ||
    value.totalPages < 0
  ) {
    throw new TypeError("Invalid review page from the API");
  }
  return Object.freeze({
    items: Object.freeze(value.items.map(mapItem)),
    totalPages: value.totalPages,
  });
}

export function mapEligibleItem(value) {
  if (
    !isRecord(value) ||
    !isGuid(value.orderItemId) ||
    !isGuid(value.orderId) ||
    !isNonBlankString(value.orderCode) ||
    !isNonBlankString(value.productName)
  ) {
    throw new TypeError("Invalid review item from the API");
  }
  const { orderItemId, orderId, orderCode, productName } = value;
  return Object.freeze({ orderItemId, orderId, orderCode, productName });
}

export function mapMyReview(value) {
  const item = mapEligibleItem(value);
  if (
    !isGuid(value.reviewId) ||
    !(Number.isInteger(value.rating) && value.rating >= 1 && value.rating <= 5) ||
    !(value.comment === null || typeof value.comment === "string") ||
    !Object.values(REVIEW_STATUS).includes(value.status)
  ) {
    throw new TypeError("Invalid customer review from the API");
  }
  parseApiDateTime(value.createdAtUtc);
  return Object.freeze({
    ...item,
    id: value.reviewId,
    rating: value.rating,
    comment: value.comment,
    status: value.status,
    moderationReason: isNonBlankString(value.moderationReason) ? value.moderationReason : null,
    createdAt: value.createdAtUtc,
  });
}

export function myReviewsKey(accountId) {
  return privateQueryKey(accountId, "reviews");
}

function pageQueryOptions(accountId, endpoint, page, mapItem) {
  return {
    queryKey: [...myReviewsKey(accountId), endpoint, page],
    queryFn: async ({ signal }) =>
      mapPage(
        await requestPrivateApi(endpoint, {
          accountId,
          query: { page, pageSize: REVIEW_PAGE_SIZE },
          signal,
        }),
        mapItem,
      ),
  };
}

export function getEligibleItemsQueryOptions(accountId, page) {
  return pageQueryOptions(accountId, "reviews.eligibleItems", page, mapEligibleItem);
}

export function getMyReviewsQueryOptions(accountId, page) {
  return pageQueryOptions(accountId, "reviews.mine", page, mapMyReview);
}

export async function saveReview(accountId, { reviewId, orderItemId, values }) {
  return mapMyReview(
    reviewId
      ? await requestPrivateApi("reviews.update", { accountId, params: { reviewId }, body: values })
      : await requestPrivateApi("reviews.create", { accountId, body: { orderItemId, ...values } }),
  );
}

export async function removeReview(accountId, reviewId) {
  await requestPrivateApi("reviews.remove", { accountId, params: { reviewId } });
}
