"use client";

import { useQuery } from "@tanstack/react-query";
import { usePrivateMutation } from "@/features/auth/use-private-mutation";
import { useSessionRecovery } from "@/features/auth/use-session-recovery";
import {
  getEligibleItemsQueryOptions,
  getMyReviewsQueryOptions,
  myReviewsKey,
  removeReview,
  saveReview,
} from "@/features/reviews/my-review-service";
import { publicEndpointKey } from "@/lib/query/public-query";

// Product pages show the same reviews and averages.
export const PUBLIC_REVIEW_KEYS = [
  "products.reviews",
  "products.reviewSummary",
  "products.list",
  "products.detail",
].map(publicEndpointKey);

export function useEligibleItems(accountId, page) {
  const query = useQuery(getEligibleItemsQueryOptions(accountId, page));
  useSessionRecovery(query.error);
  return query;
}

export function useMyReviews(accountId, page) {
  const query = useQuery(getMyReviewsQueryOptions(accountId, page));
  useSessionRecovery(query.error);
  return query;
}

function useReviewMutation(accountId, name, mutationFn) {
  return usePrivateMutation(accountId, name, {
    mutationFn,
    refreshKeys: [myReviewsKey(accountId), ...PUBLIC_REVIEW_KEYS],
  });
}

export function useSaveReview(accountId) {
  return useReviewMutation(accountId, "reviews.save", saveReview);
}

export function useRemoveReview(accountId) {
  return useReviewMutation(accountId, "reviews.remove", removeReview);
}
