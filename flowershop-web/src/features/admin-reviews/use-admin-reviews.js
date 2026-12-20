"use client";

import { useQuery } from "@tanstack/react-query";
import {
  adminReviewsKey,
  getAdminReviewsQueryOptions,
  moderateReview,
} from "@/features/admin-reviews/admin-review-service";
import { usePrivateMutation } from "@/features/auth/use-private-mutation";
import { useSessionRecovery } from "@/features/auth/use-session-recovery";
import { PUBLIC_REVIEW_KEYS } from "@/features/reviews/use-my-reviews";

export function useAdminReviews(accountId, criteria) {
  const query = useQuery(getAdminReviewsQueryOptions(accountId, criteria));
  useSessionRecovery(query.error);
  return query;
}

export function useModerateReview(accountId) {
  return usePrivateMutation(accountId, "adminReviews.moderate", {
    mutationFn: moderateReview,
    refreshKeys: [adminReviewsKey(accountId), ...PUBLIC_REVIEW_KEYS],
  });
}
