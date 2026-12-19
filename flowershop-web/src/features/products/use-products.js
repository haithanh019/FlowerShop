"use client";

import { useQuery } from "@tanstack/react-query";
import { getProductImagesQueryOptions } from "@/features/products/product-image-service";
import {
  getProductBySlugQueryOptions,
  getProductsQueryOptions,
} from "@/features/products/product-service";

export function useProducts(options) {
  return useQuery(getProductsQueryOptions(options));
}

export function useProductImages(productId) {
  return useQuery(getProductImagesQueryOptions(productId));
}

export function useProductBySlug(slug) {
  return useQuery(getProductBySlugQueryOptions(slug));
}
