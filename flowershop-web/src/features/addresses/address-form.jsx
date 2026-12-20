"use client";

import { useEffect } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import FormField from "@/components/forms/form-field";
import Button from "@/components/ui/button";
import Input from "@/components/ui/input";
import {
  ADDRESS_FIELDS,
  addressSchema,
  toAddressFormValues,
} from "@/features/addresses/address.schema";
import { useSaveAddress } from "@/features/addresses/use-addresses";
import { setFormErrors } from "@/lib/ui/form-errors";

const FIELDS = [
  { name: "recipientName", label: "Tên người nhận", autoComplete: "name" },
  { name: "recipientPhone", label: "Điện thoại người nhận", type: "tel", autoComplete: "tel" },
  {
    name: "addressLine",
    label: "Số nhà, tên đường",
    autoComplete: "address-line1",
    className: "sm:col-span-2",
  },
  { name: "ward", label: "Phường/Xã", autoComplete: "address-level3" },
  { name: "district", label: "Quận/Huyện", autoComplete: "address-level2" },
  { name: "province", label: "Tỉnh/Thành phố", autoComplete: "address-level1" },
  { name: "postalCode", label: "Mã bưu chính", autoComplete: "postal-code", optional: true },
  {
    name: "countryCode",
    label: "Mã quốc gia",
    autoComplete: "country",
    description: "2 chữ cái, ví dụ VN.",
  },
];

export default function AddressForm({ accountId, address, onSaved, onCancel }) {
  const { mutateAsync } = useSaveAddress(accountId);
  const {
    register,
    handleSubmit,
    setError,
    setFocus,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(addressSchema),
    defaultValues: toAddressFormValues(address),
  });

  useEffect(() => {
    setFocus("recipientName");
  }, [setFocus]);

  async function submit(values) {
    if (isSubmitting) return;
    let saved;
    try {
      saved = await mutateAsync({ id: address?.id, values });
    } catch (error) {
      setFormErrors(setError, error, ADDRESS_FIELDS);
      return;
    }
    onSaved(saved);
  }

  return (
    <form noValidate onSubmit={(event) => handleSubmit(submit)(event)}>
      <fieldset disabled={isSubmitting} className="grid min-w-0 items-start gap-5 sm:grid-cols-2">
        <legend className="mb-4 font-semibold text-foreground">
          {address ? "Sửa địa chỉ" : "Địa chỉ mới"}
        </legend>
        {FIELDS.map(({ name, label, type, autoComplete, optional, description, className }) => (
          <FormField
            key={name}
            label={label}
            required={!optional}
            description={optional ? "Không bắt buộc." : description}
            error={errors[name]?.message}
            className={className}
          >
            {(field) => (
              <Input {...register(name)} {...field} type={type} autoComplete={autoComplete} />
            )}
          </FormField>
        ))}
        {errors.root?.server && (
          <p
            role="alert"
            className="rounded-control bg-danger-soft p-3 text-sm text-danger sm:col-span-2"
          >
            {errors.root.server.message}
          </p>
        )}
        <div className="flex flex-wrap gap-3 sm:col-span-2">
          <Button type="submit" loading={isSubmitting}>
            Lưu địa chỉ
          </Button>
          <Button variant="secondary" onClick={onCancel}>
            Hủy
          </Button>
        </div>
      </fieldset>
    </form>
  );
}
