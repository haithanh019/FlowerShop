"use client";

import { useState } from "react";
import Button from "@/components/ui/button";
import { useOpenPayment } from "@/features/orders/use-orders";
import { getSafeErrorMessage } from "@/lib/ui/form-errors";

export default function PayButton({ accountId, orderId }) {
  const payment = useOpenPayment(accountId);
  // Stays set while the browser leaves for the payment page.
  const [leaving, setLeaving] = useState(false);

  async function pay() {
    setLeaving(true);
    try {
      window.location.assign(await payment.mutateAsync(orderId));
    } catch {
      // The message is shown from payment.error.
      setLeaving(false);
    }
  }

  return (
    <div className="grid justify-items-start gap-2">
      <Button size="lg" loading={leaving} disabled={leaving} onClick={() => void pay()}>
        Thanh toán ngay
      </Button>
      {payment.error && (
        <p role="alert" className="text-sm text-danger">
          {getSafeErrorMessage(payment.error)}
        </p>
      )}
    </div>
  );
}
