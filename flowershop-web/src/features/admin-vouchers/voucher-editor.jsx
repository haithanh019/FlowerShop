"use client";

import QueryState from "@/components/common/query-state";
import { useAdminVoucher } from "@/features/admin-vouchers/use-admin-vouchers";
import VoucherForm from "@/features/admin-vouchers/voucher-form";

export default function VoucherEditor({ accountId, voucherId }) {
  const query = useAdminVoucher(accountId, voucherId);
  return (
    <QueryState query={query} label="Đang tải mã giảm giá...">
      {(voucher) => <VoucherForm accountId={accountId} voucher={voucher} />}
    </QueryState>
  );
}
