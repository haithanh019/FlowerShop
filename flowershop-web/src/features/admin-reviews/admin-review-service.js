import { mapMyReview } from "@/features/reviews/my-review-service";
import { REVIEW_PAGE_SIZE } from "@/features/reviews/review-service";
import { mapPage } from "@/lib/api/page-dto";
import { requestPrivateApi } from "@/lib/api/private-client";
import { privateQueryKey } from "@/lib/query/private-cache";

export function adminReviewsKey(accountId) {
  return privateQueryKey(accountId, "admin-reviews");
}

export function getAdminReviewsQueryOptions(accountId, { status, rating, page }) {
  return {
    queryKey: [...adminReviewsKey(accountId), { status, rating, page }],
    queryFn: async ({ signal }) =>
      mapPage(
        await requestPrivateApi("adminReviews.list", {
          accountId,
          query: {
            page,
            pageSize: REVIEW_PAGE_SIZE,
            ...(status !== undefined && { status }),
            ...(rating !== undefined && { rating }),
          },
          signal,
        }),
        mapMyReview,
      ),
  };
}

export async function moderateReview(accountId, { reviewId, status, moderationReason = null }) {
  await requestPrivateApi("adminReviews.updateStatus", {
    accountId,
    params: { reviewId },
    body: { status, moderationReason },
  });
}
