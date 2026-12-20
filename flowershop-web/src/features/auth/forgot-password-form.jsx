"use client";

import { useState } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import FormField from "@/components/forms/form-field";
import Button from "@/components/ui/button";
import Input from "@/components/ui/input";
import { setFormErrors } from "@/lib/ui/form-errors";
import { requestAccountAction } from "./account-client";
import AuthMessage from "./auth-message";
import { forgotPasswordSchema } from "./auth.schema";

export default function ForgotPasswordForm() {
  const [sent, setSent] = useState(false);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(forgotPasswordSchema), defaultValues: { email: "" } });

  async function submit(values) {
    if (isSubmitting) return;
    try {
      await requestAccountAction("forgot-password", values);
      setSent(true);
    } catch (error) {
      setFormErrors(setError, error, ["email"]);
    }
  }

  if (sent) {
    return (
      <AuthMessage success>
        Nếu email này có tài khoản, liên kết đặt lại mật khẩu sẽ đến trong ít phút. Hãy kiểm tra cả
        hộp thư rác.
      </AuthMessage>
    );
  }
  return (
    <form
      method="post"
      action="/api/auth/forgot-password"
      noValidate
      onSubmit={(event) => handleSubmit(submit)(event)}
      className="mt-6"
    >
      <fieldset disabled={isSubmitting} className="grid min-w-0 gap-5">
        <legend className="sr-only">Email của tài khoản</legend>
        <FormField label="Email" required error={errors.email?.message}>
          {(field) => (
            <Input {...register("email")} {...field} type="email" autoComplete="username" />
          )}
        </FormField>
        {errors.root?.server && (
          <p role="alert" className="rounded-control bg-danger-soft p-3 text-sm text-danger">
            {errors.root.server.message}
          </p>
        )}
        <Button type="submit" loading={isSubmitting} className="w-full">
          Gửi liên kết
        </Button>
      </fieldset>
      <p className="mt-5 text-sm">
        <Link href="/login" className="font-semibold text-primary underline">
          Quay lại đăng nhập
        </Link>
      </p>
    </form>
  );
}
