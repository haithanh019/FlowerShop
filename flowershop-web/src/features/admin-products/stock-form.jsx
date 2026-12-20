"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import FormError from "@/components/forms/form-error";
import FormField from "@/components/forms/form-field";
import Button from "@/components/ui/button";
import Input from "@/components/ui/input";
import { stockSchema } from "@/features/admin-products/product.schema";
import { useChangeStock } from "@/features/admin-products/use-admin-products";
import { setFormErrors } from "@/lib/ui/form-errors";
import { notify } from "@/lib/ui/notify";

export default function StockForm({ accountId, product }) {
  const { id, stockQuantity, isActive } = product;
  const { mutateAsync } = useChangeStock(accountId);
  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(stockSchema), defaultValues: { quantity: "" } });

  async function submit(action, { quantity }) {
    if (isSubmitting) return;
    if (action === "decreaseStock" && quantity > stockQuantity) {
      setError("quantity", { message: `Trong kho chỉ còn ${stockQuantity}.` });
      return;
    }
    try {
      await mutateAsync({ action, id, quantity });
    } catch (error) {
      setFormErrors(setError, error, ["quantity"]);
      return;
    }
    reset();
    notify("success", "Đã cập nhật tồn kho.");
  }

  // The pressed button decides the direction. The Enter key uses the first button.
  function handleStock(event) {
    const action = event.nativeEvent.submitter?.value || "increaseStock";
    return handleSubmit((values) => submit(action, values))(event);
  }

  return (
    <form noValidate onSubmit={handleStock} className="grid gap-4">
      <p className="text-sm text-foreground">
        Hiện có: <strong>{stockQuantity}</strong>
      </p>
      <FormField
        label="Số lượng thay đổi"
        description={isActive ? undefined : "Sản phẩm ngừng bán chỉ có thể nhập thêm."}
        error={errors.quantity?.message}
        className="max-w-xs"
      >
        {(field) => <Input {...register("quantity")} {...field} inputMode="numeric" />}
      </FormField>
      <FormError error={errors.root?.server} />
      <div className="flex flex-wrap gap-3">
        <Button type="submit" value="increaseStock" disabled={isSubmitting}>
          Nhập thêm
        </Button>
        <Button
          type="submit"
          value="decreaseStock"
          variant="secondary"
          disabled={isSubmitting || !isActive}
        >
          Giảm bớt
        </Button>
      </div>
    </form>
  );
}
