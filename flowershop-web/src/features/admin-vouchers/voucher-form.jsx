"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";
import EnumOptions from "@/components/forms/enum-options";
import FormError from "@/components/forms/form-error";
import FormField from "@/components/forms/form-field";
import Button from "@/components/ui/button";
import Input from "@/components/ui/input";
import Select from "@/components/ui/select";
import Textarea from "@/components/ui/textarea";
import { DISCOUNT_TYPE } from "@/constants/enums";
import { useSaveVoucher } from "@/features/admin-vouchers/use-admin-vouchers";
import {
  toVoucherFormValues,
  toVoucherRequest,
  VOUCHER_FIELDS,
  voucherSchema,
} from "@/features/admin-vouchers/voucher.schema";
import { setFormErrors } from "@/lib/ui/form-errors";
import { notify } from "@/lib/ui/notify";

export default function VoucherForm({ accountId, voucher }) {
  const router = useRouter();
  const { mutateAsync } = useSaveVoucher(accountId);
  const {
    control,
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(voucherSchema),
    defaultValues: toVoucherFormValues(voucher),
  });
  const isPercentage =
    Number(useWatch({ control, name: "discountType" })) === DISCOUNT_TYPE.Percentage;

  async function submit(values) {
    if (isSubmitting) return;
    try {
      await mutateAsync({ voucherId: voucher?.id, body: toVoucherRequest(values, voucher) });
    } catch (error) {
      setFormErrors(setError, error, VOUCHER_FIELDS);
      return;
    }
    notify("success", "Đã lưu mã giảm giá.");
    router.push("/admin/vouchers");
  }

  function renderInput(name, label, { required, description, ...props } = {}) {
    return (
      <FormField
        label={label}
        required={required}
        description={description}
        error={errors[name]?.message}
      >
        {(field) => <Input {...register(name)} {...field} {...props} />}
      </FormField>
    );
  }

  return (
    <form noValidate onSubmit={(event) => handleSubmit(submit)(event)}>
      <fieldset
        disabled={isSubmitting}
        className="grid min-w-0 items-start gap-5 rounded-panel border border-border bg-surface p-5 sm:grid-cols-2"
      >
        <legend className="sr-only">Thông tin mã giảm giá</legend>
        {voucher?.usedCount > 0 && (
          <p className="rounded-control bg-warning-soft p-3 text-sm text-warning sm:col-span-2">
            Mã đã được dùng trong đơn hàng, nên không thể đổi loại giảm, mức giảm, đơn tối thiểu và
            thời gian bắt đầu.
          </p>
        )}
        {renderInput("code", "Mã giảm giá", {
          required: true,
          readOnly: Boolean(voucher),
          autoCapitalize: "characters",
          description: voucher
            ? "Mã không thể thay đổi sau khi tạo."
            : "Chữ không dấu, số, dấu - hoặc _. Mã được lưu bằng chữ in hoa.",
        })}
        <FormField label="Loại giảm" required error={errors.discountType?.message}>
          {(field) => (
            <Select {...register("discountType")} {...field}>
              <EnumOptions name="DiscountType" />
            </Select>
          )}
        </FormField>
        {renderInput("discountValue", isPercentage ? "Mức giảm (%)" : "Mức giảm (₫)", {
          required: true,
          inputMode: "decimal",
        })}
        {isPercentage &&
          renderInput("maxDiscountAmount", "Giảm tối đa (₫)", {
            inputMode: "decimal",
            description: "Để trống nếu không giới hạn.",
          })}
        {renderInput("minOrderAmount", "Đơn tối thiểu (₫)", {
          inputMode: "decimal",
          description: "Để trống nếu áp dụng cho mọi đơn.",
        })}
        {renderInput("usageLimit", "Tổng số lượt", {
          inputMode: "numeric",
          description: "Để trống nếu không giới hạn.",
        })}
        {renderInput("perUserLimit", "Số lượt mỗi khách", {
          inputMode: "numeric",
          description: "Để trống nếu không giới hạn.",
        })}
        {renderInput("startAt", "Bắt đầu", {
          required: true,
          type: "datetime-local",
          description: "Giờ Việt Nam.",
        })}
        {renderInput("endAt", "Kết thúc", {
          required: true,
          type: "datetime-local",
          description: "Giờ Việt Nam.",
        })}
        <FormField
          label="Mô tả"
          description="Khách hàng thấy nội dung này."
          error={errors.description?.message}
          className="sm:col-span-2"
        >
          {(field) => <Textarea {...register("description")} {...field} />}
        </FormField>
        <div className="grid gap-4 sm:col-span-2">
          <FormError error={errors.root?.server} />
          <div className="flex flex-wrap items-center gap-3">
            <Button type="submit" loading={isSubmitting}>
              Lưu mã giảm giá
            </Button>
            <Link
              href="/admin/vouchers"
              prefetch={false}
              className="inline-flex min-h-11 items-center px-2 text-sm font-semibold text-primary underline"
            >
              Hủy
            </Link>
          </div>
        </div>
      </fieldset>
    </form>
  );
}
