"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useSessionRecovery } from "@/features/auth/use-session-recovery";
import { privateQueryKey } from "@/lib/query/private-cache";

// For writes whose result the Backend decides, such as totals or the default address: the affected
// queries are read again afterwards, also after a failure, because a request that timed out may
// still have been saved. The mutation stays pending until those reads end.
export function usePrivateMutation(accountId, name, { mutationFn, refreshKeys }) {
  const client = useQueryClient();
  const mutation = useMutation({
    mutationKey: privateQueryKey(accountId, name),
    mutationFn: (input) => mutationFn(accountId, input),
    onSettled: () =>
      Promise.all(refreshKeys.map((queryKey) => client.invalidateQueries({ queryKey }))),
  });
  useSessionRecovery(mutation.error);
  return mutation;
}
