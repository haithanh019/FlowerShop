"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import LoadingState from "@/components/common/loading-state";
import Button from "@/components/ui/button";
import { setFormErrors } from "@/lib/ui/form-errors";
import { requestAccountAction } from "./account-client";
import AuthMessage from "./auth-message";
import { resetPasswordSchema, verifyEmailSchema } from "./auth.schema";
import PasswordField from "./password-field";
import { useLinkCode } from "./use-link-code";

function ResetFields({ code }) {
  const [done, setDone] = useState(false);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { code, password: "", confirmPassword: "" },
  });

  async function submit(values) {
    if (isSubmitting) return;
    try {
      await requestAccountAction("reset-password", values);
      setDone(true);
    } catch (error) {
      setFormErrors(setError, error, ["password", "confirmPassword"]);
    }
  }

  if (done) {
    return (
      <AuthMessage success href="/login" linkText="Đăng nhập">
        Đã đổi mật khẩu. Vui lòng đăng nhập bằng mật khẩu mới.
      </AuthMessage>
    );
  }
  return (
    <form
      method="post"
      action="/api/auth/reset-password"
      noValidate
      onSubmit={(event) => handleSubmit(submit)(event)}
      className="mt-6"
    >
      <fieldset disabled={isSubmitting} className="grid min-w-0 gap-5">
        <legend className="sr-only">Mật khẩu mới</legend>
        <PasswordField
          label="Mật khẩu mới"
          registration={register("password")}
          error={errors.password?.message}
          description="Từ 8 đến 128 ký tự."
        />
        <PasswordField
          label="Xác nhận mật khẩu"
          registration={register("confirmPassword")}
          error={errors.confirmPassword?.message}
        />
        {errors.root?.server && (
          <p role="alert" className="rounded-control bg-danger-soft p-3 text-sm text-danger">
            {errors.root.server.message}
          </p>
        )}
        <Button type="submit" loading={isSubmitting} className="w-full">
          Đổi mật khẩu
        </Button>
      </fieldset>
    </form>
  );
}

export default function ResetPasswordForm() {
  const code = useLinkCode();
  if (code === null) return <LoadingState label="Đang mở liên kết..." />;
  if (!verifyEmailSchema.safeParse({ code }).success) {
    return (
      <AuthMessage href="/forgot-password" linkText="Gửi liên kết mới">
        Liên kết không đầy đủ. Hãy mở lại từ mail hoặc yêu cầu liên kết mới.
      </AuthMessage>
    );
  }
  return <ResetFields key={code} code={code} />;
}
