"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSessionRecovery } from "@/features/auth/use-session-recovery";
import {
  getProfileQueryOptions,
  resendVerification,
  updateProfile,
} from "@/features/profile/profile-service";
import { privateQueryKey } from "@/lib/query/private-cache";

export function useProfile(accountId) {
  const query = useQuery(getProfileQueryOptions(accountId));
  useSessionRecovery(query.error);
  return query;
}

export function useResendVerification(accountId) {
  const mutation = useMutation({
    mutationKey: privateQueryKey(accountId, "profile.resendVerification"),
    mutationFn: () => resendVerification(accountId),
  });
  useSessionRecovery(mutation.error);
  return mutation;
}

export function useUpdateProfile(accountId) {
  const client = useQueryClient();
  const mutation = useMutation({
    mutationKey: privateQueryKey(accountId, "profile.update"),
    mutationFn: (values) => updateProfile(accountId, values),
    onSuccess: (profile) => {
      // A late response must not restore private data that logout has already cleared.
      client.setQueryData(
        getProfileQueryOptions(accountId).queryKey,
        (current) => current && profile,
      );
    },
  });
  useSessionRecovery(mutation.error);
  return mutation;
}
