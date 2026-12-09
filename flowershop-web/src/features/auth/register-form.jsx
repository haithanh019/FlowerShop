"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import Button from "@/components/ui/button";
import Input from "@/components/ui/input";
import FormField from "@/components/forms/form-field";
import { ApiError } from "@/lib/api/api-error";
import { getErrorMessage } from "@/lib/api/error-codes";
import { registerSchema } from "./auth.schema";
import { requestRegistration } from "./register-client";
import PasswordField from "./password-field";

const defaultValues = { fullName: "", email: "", password: "", confirmPassword: "" };

export default function RegisterForm() {
  const lock = useRef(false);
  const [busy, setBusy] = useState(false);
  const [registered, setRegistered] = useState(false);
  const {
    register,
    handleSubmit,
    reset,
    setError,
    clearErrors,
    formState: { errors },
  } = useForm({ resolver: zodResolver(registerSchema), defaultValues });

  async function submit(values) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    clearErrors("root");
    let succeeded = false;
    try {
      await requestRegistration(values);
      succeeded = true;
      reset();
      setRegistered(true);
    } catch (error) {
      if (error instanceof ApiError) {
        for (const field of Object.keys(defaultValues)) {
          if (Object.hasOwn(error.fieldErrors, field)) {
            setError(field, { type: "server", message: "Vui lòng kiểm tra lại thông tin." });
          }
        }
        if (error.code === "EMAIL_ALREADY_REGISTERED") {
          setError("email", {
            type: "server",
            message: getErrorMessage("EMAIL_ALREADY_REGISTERED"),
          });
          return;
        }
      }
      const message =
        error instanceof ApiError
          ? getErrorMessage(error.code, error.status)
          : getErrorMessage("UNKNOWN_ERROR");
      setError("root.server", { type: "server", message });
    } finally {
      if (!succeeded) lock.current = false;
      setBusy(false);
    }
  }

  if (registered) {
    return (
      <div className="mt-6 grid gap-4">
        <p
          role="status"
          className="rounded-control bg-success-soft p-4 text-sm font-medium text-success"
        >
          Đăng ký thành công. Bạn có thể đăng nhập bằng tài khoản vừa tạo.
        </p>
        <Link
          href="/login"
          className="inline-flex min-h-11 items-center justify-center rounded-control bg-primary px-4 font-semibold text-on-primary hover:bg-primary-hover"
        >
          Đăng nhập
        </Link>
      </div>
    );
  }

  return (
    <form
      method="post"
      action="/api/auth/register"
      noValidate
      onSubmit={(event) => handleSubmit(submit)(event)}
      className="mt-6"
    >
      <fieldset disabled={busy} className="grid min-w-0 gap-5">
        <legend className="sr-only">Thông tin đăng ký</legend>
        <FormField label="Họ và tên" required error={errors.fullName?.message}>
          {(field) => <Input {...register("fullName")} {...field} autoComplete="name" />}
        </FormField>
        <FormField label="Email" required error={errors.email?.message}>
          {(field) => <Input {...register("email")} {...field} type="email" autoComplete="email" />}
        </FormField>
        <PasswordField
          label="Mật khẩu"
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
          <p
            role="alert"
            className="rounded-control bg-danger-soft p-3 text-sm break-words text-danger"
          >
            {errors.root.server.message}
          </p>
        )}
        <Button type="submit" loading={busy} className="w-full">
          Đăng ký
        </Button>
      </fieldset>
      <p className="mt-5 text-sm text-muted">
        Đã có tài khoản?{" "}
        <Link href="/login" className="font-semibold text-primary underline">
          Đăng nhập
        </Link>
      </p>
    </form>
  );
}
