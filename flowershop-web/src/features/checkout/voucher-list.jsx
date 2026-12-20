"use client";

import Button from "@/components/ui/button";
import { useVouchers } from "@/features/checkout/use-checkout";
import { describeVoucher } from "@/features/checkout/voucher-text";
import { formatDateTime } from "@/utils/date-time";

// Optional help: a failure hides the list, and a code can still be typed.
export default function VoucherList({ accountId, disabled, onUse }) {
  const { data } = useVouchers(accountId);
  if (!data?.length) return null;
  return (
    <details className="rounded-control border border-dashed border-primary/40 p-4 text-sm">
      <summary className="cursor-pointer font-semibold text-primary">
        Mã giảm giá của bạn ({data.length})
      </summary>
      <ul className="mt-3 grid max-h-72 gap-3 overflow-y-auto">
        {data.map((voucher) => (
          <li key={voucher.code} className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0 flex-1 wrap-break-word text-muted">
              <p className="font-semibold text-foreground">{voucher.code}</p>
              <p>{describeVoucher(voucher)}</p>
              {voucher.description && <p>{voucher.description}</p>}
              <p>Hết hạn: {formatDateTime(voucher.endAtUtc)}</p>
            </div>
            <Button
              size="sm"
              variant="secondary"
              aria-label={`Dùng mã ${voucher.code}`}
              disabled={disabled}
              onClick={() => onUse(voucher.code)}
            >
              Dùng
            </Button>
          </li>
        ))}
      </ul>
    </details>
  );
}
