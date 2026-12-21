"use client";

import { useQueries, useQuery } from "@tanstack/react-query";
import {
  getProductImagesQueryOptions,
  getProductPhotoQueryOptions,
} from "@/features/products/product-image-service";
import {
  getProductByIdQueryOptions,
  getProductBySlugQueryOptions,
  getProductsQueryOptions,
} from "@/features/products/product-service";

export function useProducts(options) {
  return useQuery(getProductsQueryOptions(options));
}

export function useProductsById(ids) {
  return useQueries({ queries: ids.map(getProductByIdQueryOptions) });
}

export function useProductImages(productId) {
  return useQuery(getProductImagesQueryOptions(productId));
}

export function useProductPhoto(productId, enabled) {
  return useQuery({ ...getProductPhotoQueryOptions(productId), enabled });
}

// initialData comes from the server render; undefined means the browser loads the product itself.
export function useProductBySlug(slug, initialData) {
  return useQuery({ ...getProductBySlugQueryOptions(slug), initialData });
}
