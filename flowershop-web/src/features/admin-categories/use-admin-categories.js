"use client";

import { usePrivateMutation } from "@/features/auth/use-private-mutation";
import { requestPrivateApi } from "@/lib/api/private-client";
import { publicEndpointKey } from "@/lib/query/public-query";

const REFRESH_KEYS = ["categories.list", "categories.detail"].map(publicEndpointKey);

// Without an id the category is created.
export function useSaveCategory(accountId) {
  return usePrivateMutation(accountId, "adminCategories.save", {
    mutationFn: (account, { id, values }) =>
      requestPrivateApi(id ? "adminCategories.update" : "adminCategories.create", {
        accountId: account,
        params: id ? { id } : undefined,
        body: values,
      }),
    refreshKeys: REFRESH_KEYS,
  });
}

export function useRemoveCategory(accountId) {
  return usePrivateMutation(accountId, "adminCategories.remove", {
    mutationFn: (account, id) =>
      requestPrivateApi("adminCategories.remove", { accountId: account, params: { id } }),
    refreshKeys: REFRESH_KEYS,
  });
}
