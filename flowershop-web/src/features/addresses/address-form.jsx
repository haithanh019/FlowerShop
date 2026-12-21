"use client";

import { useEffect } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import FormError from "@/components/forms/form-error";
import FormField from "@/components/forms/form-field";
import Button from "@/components/ui/button";
import Input from "@/components/ui/input";
import {
  ADDRESS_FIELDS,
  addressSchema,
  HOME_COUNTRY,
  toAddressFormValues,
} from "@/features/addresses/address.schema";
import AreaFields from "@/features/addresses/area-fields";
import { useSaveAddress } from "@/features/addresses/use-addresses";
import { useProfile } from "@/features/profile/use-profile";
import { setFormErrors } from "@/lib/ui/form-errors";

export default function AddressForm({ accountId, address, onSaved, onCancel }) {
  const { mutateAsync } = useSaveAddress(accountId);
  const { data: profile } = useProfile(accountId);
  const {
    control,
    register,
    handleSubmit,
    getValues,
    setError,
    setFocus,
    setValue,
    watch,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(addressSchema),
    defaultValues: toAddressFormValues(address),
  });

  useEffect(() => {
    setFocus("recipientName");
  }, [setFocus]);

  // Most customers order for themselves. What they have already written stays.
  const isNew = !address;
  useEffect(() => {
    if (!isNew || !profile || getValues("recipientName") || getValues("recipientPhone")) return;
    setValue("recipientName", profile.fullName);
    setValue("recipientPhone", profile.phoneNumber ?? "");
  }, [isNew, profile, getValues, setValue]);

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

  const renderInput = (name, label, props, { required = true, description, className } = {}) => (
    <FormField
      label={label}
      required={required}
      description={description}
      error={errors[name]?.message}
      className={className}
    >
      {(field) => <Input {...register(name)} {...field} {...props} />}
    </FormField>
  );

  return (
    <form noValidate onSubmit={(event) => handleSubmit(submit)(event)}>
      <fieldset disabled={isSubmitting} className="grid min-w-0 items-start gap-5 sm:grid-cols-2">
        <legend className="mb-4 font-semibold text-foreground">
          {address ? "Sửa địa chỉ" : "Địa chỉ mới"}
        </legend>
        {renderInput("recipientName", "Tên người nhận", { autoComplete: "name" })}
        {renderInput("recipientPhone", "Điện thoại người nhận", {
          type: "tel",
          autoComplete: "tel",
          placeholder: "0912 345 678",
        })}
        <AreaFields control={control} watch={watch} setValue={setValue} />
        {renderInput("addressLine", "Số nhà, tên đường", {
          autoComplete: "address-line1",
          placeholder: "Ví dụ: 12 Lê Lợi",
        })}
        {/* Orders are delivered in Vietnam without a postal code. Older addresses may have both. */}
        {address?.postalCode &&
          renderInput(
            "postalCode",
            "Mã bưu chính",
            { autoComplete: "postal-code" },
            { required: false, description: "Không bắt buộc." },
          )}
        {address &&
          address.countryCode !== HOME_COUNTRY &&
          renderInput(
            "countryCode",
            "Mã quốc gia",
            { autoComplete: "country" },
            { description: "2 chữ cái, ví dụ VN." },
          )}
        <div className="sm:col-span-2 empty:hidden">
          <FormError error={errors.root?.server} />
        </div>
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
