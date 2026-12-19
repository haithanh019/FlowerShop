"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import ErrorState from "@/components/common/error-state";
import LoadingState from "@/components/common/loading-state";
import FormField from "@/components/forms/form-field";
import Button from "@/components/ui/button";
import Input from "@/components/ui/input";
import { profileSchema } from "@/features/profile/profile.schema";
import { useProfile, useUpdateProfile } from "@/features/profile/use-profile";
import { ApiError } from "@/lib/api/api-error";
import { getErrorMessage } from "@/lib/api/error-codes";
import { notify } from "@/lib/ui/notify";

const toFormValues = ({ fullName, phoneNumber }) => ({ fullName, phoneNumber: phoneNumber ?? "" });

function ProfileFields({ accountId, profile }) {
  const { mutateAsync } = useUpdateProfile(accountId);
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isDirty, isSubmitting },
  } = useForm({ resolver: zodResolver(profileSchema), defaultValues: toFormValues(profile) });

  async function submit(values) {
    if (isSubmitting) return;
    try {
      reset(toFormValues(await mutateAsync(values)));
      notify("success", "Đã lưu thông tin tài khoản.");
    } catch (error) {
      const known = error instanceof ApiError;
      for (const field of ["fullName", "phoneNumber"]) {
        if (known && Object.hasOwn(error.fieldErrors, field)) {
          setError(field, { type: "server", message: error.fieldErrors[field] });
        }
      }
      setError("root.server", {
        type: "server",
        message: known
          ? getErrorMessage(error.code, error.status)
          : getErrorMessage("UNKNOWN_ERROR"),
      });
    }
  }

  return (
    <form noValidate onSubmit={(event) => handleSubmit(submit)(event)}>
      <fieldset disabled={isSubmitting} className="grid min-w-0 gap-5">
        <legend className="sr-only">Thông tin cá nhân</legend>
        <FormField label="Email" description="Email dùng để đăng nhập và không thể thay đổi.">
          {(field) => <Input {...field} type="email" value={profile.email} readOnly />}
        </FormField>
        <FormField label="Họ và tên" required error={errors.fullName?.message}>
          {(field) => <Input {...register("fullName")} {...field} autoComplete="name" />}
        </FormField>
        <FormField
          label="Số điện thoại"
          description="Không bắt buộc."
          error={errors.phoneNumber?.message}
        >
          {(field) => (
            <Input {...register("phoneNumber")} {...field} type="tel" autoComplete="tel" />
          )}
        </FormField>
        {errors.root?.server && (
          <p role="alert" className="rounded-control bg-danger-soft p-3 text-sm text-danger">
            {errors.root.server.message}
          </p>
        )}
        <Button
          type="submit"
          loading={isSubmitting}
          disabled={!isDirty}
          className="justify-self-start"
        >
          Lưu thay đổi
        </Button>
      </fieldset>
    </form>
  );
}

export default function ProfileForm({ accountId }) {
  const query = useProfile(accountId);

  if (query.isPending) return <LoadingState label="Đang tải thông tin tài khoản..." />;
  if (query.isError) {
    return (
      <ErrorState
        error={query.error}
        onRetry={() => void query.refetch()}
        retrying={query.isFetching}
      />
    );
  }
  return <ProfileFields accountId={accountId} profile={query.data} />;
}
