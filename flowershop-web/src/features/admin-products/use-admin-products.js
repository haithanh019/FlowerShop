"use client";

import { useQuery } from "@tanstack/react-query";
import {
  adminProductsKey,
  changeImages,
  changeStock,
  getAdminImagesQueryOptions,
  getAdminProductQueryOptions,
  getAdminProductsQueryOptions,
  getLowStockQueryOptions,
  saveProduct,
} from "@/features/admin-products/admin-product-service";
import { usePrivateMutation } from "@/features/auth/use-private-mutation";
import { useSessionRecovery } from "@/features/auth/use-session-recovery";
import { publicEndpointKey } from "@/lib/query/public-query";

const PUBLIC_KEYS = ["products.list", "products.detail", "products.images"].map(publicEndpointKey);

function useAdminQuery(options) {
  const query = useQuery(options);
  useSessionRecovery(query.error);
  return query;
}

export function useAdminProducts(accountId, criteria) {
  return useAdminQuery(getAdminProductsQueryOptions(accountId, criteria));
}

export function useLowStock(accountId) {
  return useAdminQuery(getLowStockQueryOptions(accountId));
}

export function useAdminProduct(accountId, productId) {
  return useAdminQuery(getAdminProductQueryOptions(accountId, productId));
}

export function useAdminImages(accountId, productId) {
  return useAdminQuery(getAdminImagesQueryOptions(accountId, productId));
}

function useProductMutation(accountId, name, mutationFn) {
  return usePrivateMutation(accountId, name, {
    mutationFn,
    refreshKeys: [adminProductsKey(accountId), ...PUBLIC_KEYS],
  });
}

export function useSaveProduct(accountId) {
  return useProductMutation(accountId, "adminProducts.save", saveProduct);
}

export function useChangeStock(accountId) {
  return useProductMutation(accountId, "adminProducts.stock", changeStock);
}

export function useChangeImages(accountId) {
  return useProductMutation(accountId, "adminProducts.images", changeImages);
}
