"use client";

import { useQuery } from "@tanstack/react-query";
import {
  getAddressesQueryOptions,
  removeAddress,
  saveAddress,
  setDefaultAddress,
} from "@/features/addresses/address-service";
import { usePrivateMutation } from "@/features/auth/use-private-mutation";
import { useSessionRecovery } from "@/features/auth/use-session-recovery";

export function useAddresses(accountId) {
  const query = useQuery(getAddressesQueryOptions(accountId));
  useSessionRecovery(query.error);
  return query;
}

function useAddressMutation(accountId, name, mutationFn) {
  const refreshKeys = [getAddressesQueryOptions(accountId).queryKey];
  return usePrivateMutation(accountId, name, { mutationFn, refreshKeys });
}

export function useSaveAddress(accountId) {
  return useAddressMutation(accountId, "addresses.save", saveAddress);
}

export function useRemoveAddress(accountId) {
  return useAddressMutation(accountId, "addresses.remove", removeAddress);
}

export function useSetDefaultAddress(accountId) {
  return useAddressMutation(accountId, "addresses.setDefault", setDefaultAddress);
}
