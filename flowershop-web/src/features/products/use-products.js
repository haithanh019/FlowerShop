"use client";

import { useQuery } from "@tanstack/react-query";
import {
  getProductBySlugQueryOptions,
  getProductsQueryOptions,
} from "@/features/products/product-service";

export function useProducts(options) {
  return useQuery(getProductsQueryOptions(options));
}

export function useProductBySlug(slug) {
  return useQuery(getProductBySlugQueryOptions(slug));
}
