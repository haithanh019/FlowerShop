"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useSessionRecovery } from "@/features/auth/use-session-recovery";
import { privateQueryKey } from "@/lib/query/private-cache";

// For writes whose result the Backend decides, such as totals or the default address: the query
// is read again afterwards. It is also read after a failure, because a request that timed out may
// still have been saved. The mutation stays pending until that read ends.
export function usePrivateMutation(accountId, name, { mutationFn, refreshKey }) {
  const client = useQueryClient();
  const mutation = useMutation({
    mutationKey: privateQueryKey(accountId, name),
    mutationFn: (input) => mutationFn(accountId, input),
    onSettled: () => client.invalidateQueries({ queryKey: refreshKey }),
  });
  useSessionRecovery(mutation.error);
  return mutation;
}
