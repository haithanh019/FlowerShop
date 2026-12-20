"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import FormError from "@/components/forms/form-error";
import FormField from "@/components/forms/form-field";
import Button from "@/components/ui/button";
import Input from "@/components/ui/input";
import { refundSchema } from "@/features/admin-orders/refund.schema";
import { useChangeOrder } from "@/features/admin-orders/use-admin-orders";
import { setFormErrors } from "@/lib/ui/form-errors";
import { notify } from "@/lib/ui/notify";
import { formatCurrency } from "@/utils/currency";

// The shop sends the money back by hand. This only records that it was done.
export default function RefundForm({ accountId, orderId, amount, onDone }) {
  const { mutateAsync } = useChangeOrder(accountId);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(refundSchema),
    defaultValues: { transactionReference: "" },
  });

  async function submit(body) {
    if (isSubmitting) return;
    try {
      await mutateAsync({ action: "confirmRefund", orderId, body });
    } catch (error) {
      setFormErrors(setError, error, ["transactionReference"]);
      return;
    }
    notify("success", "Đã ghi nhận hoàn tiền.");
    onDone();
  }

  return (
    <form
      noValidate
      aria-labelledby="refund-title"
      onSubmit={(event) => handleSubmit(submit)(event)}
      className="grid w-full gap-4 rounded-panel border border-border bg-surface p-5"
    >
      <h2 id="refund-title" className="text-lg font-semibold text-foreground">
        Cần hoàn tiền cho khách hàng
      </h2>
      <p className="text-sm text-muted">
        Hãy chuyển lại <strong className="text-foreground">{formatCurrency(amount)}</strong> cho
        khách hàng trước, rồi nhập mã giao dịch. Không thể sửa sau khi xác nhận.
      </p>
      <FormField
        label="Mã giao dịch hoàn tiền"
        error={errors.transactionReference?.message}
        className="max-w-sm"
      >
        {(field) => <Input {...register("transactionReference")} {...field} autoComplete="off" />}
      </FormField>
      <FormError error={errors.root?.server} />
      <Button type="submit" loading={isSubmitting} className="justify-self-start">
        Đã hoàn tiền
      </Button>
    </form>
  );
}
