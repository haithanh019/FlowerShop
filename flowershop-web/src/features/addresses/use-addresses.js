"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  getAddressesQueryOptions,
  removeAddress,
  saveAddress,
  setDefaultAddress,
} from "@/features/addresses/address-service";
import { useSessionRecovery } from "@/features/auth/use-session-recovery";
import { privateQueryKey } from "@/lib/query/private-cache";

export function useAddresses(accountId) {
  const query = useQuery(getAddressesQueryOptions(accountId));
  useSessionRecovery(query.error);
  return query;
}

// The Backend may move the default to another address, so the whole list is read again. It is
// also read after a failure: a request that timed out may still have been saved.
function useAddressMutation(accountId, name, mutationFn) {
  const client = useQueryClient();
  const mutation = useMutation({
    mutationKey: privateQueryKey(accountId, name),
    mutationFn: (input) => mutationFn(accountId, input),
    onSettled: () =>
      client.invalidateQueries({ queryKey: getAddressesQueryOptions(accountId).queryKey }),
  });
  useSessionRecovery(mutation.error);
  return mutation;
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
