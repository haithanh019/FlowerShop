"use client";

import { useQuery } from "@tanstack/react-query";
import {
  getProductReviewsQueryOptions,
  getReviewSummaryQueryOptions,
} from "@/features/reviews/review-service";

export function useReviewSummary(productId) {
  return useQuery(getReviewSummaryQueryOptions(productId));
}

export function useProductReviews(productId, options) {
  return useQuery(getProductReviewsQueryOptions(productId, options));
}
