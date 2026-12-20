"use client";

import { useQuery } from "@tanstack/react-query";
import {
  adminVouchersKey,
  getAdminVoucherQueryOptions,
  getAdminVouchersQueryOptions,
  saveVoucher,
  setVoucherActive,
} from "@/features/admin-vouchers/admin-voucher-service";
import { usePrivateMutation } from "@/features/auth/use-private-mutation";
import { useSessionRecovery } from "@/features/auth/use-session-recovery";

export function useAdminVouchers(accountId, criteria) {
  const query = useQuery(getAdminVouchersQueryOptions(accountId, criteria));
  useSessionRecovery(query.error);
  return query;
}

export function useAdminVoucher(accountId, voucherId) {
  const query = useQuery(getAdminVoucherQueryOptions(accountId, voucherId));
  useSessionRecovery(query.error);
  return query;
}

export function useSaveVoucher(accountId) {
  return usePrivateMutation(accountId, "adminVouchers.save", {
    mutationFn: saveVoucher,
    refreshKeys: [adminVouchersKey(accountId)],
  });
}

export function useSetVoucherActive(accountId) {
  return usePrivateMutation(accountId, "adminVouchers.active", {
    mutationFn: setVoucherActive,
    refreshKeys: [adminVouchersKey(accountId)],
  });
}
