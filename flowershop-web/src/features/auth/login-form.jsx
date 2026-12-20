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
import { useAuth } from "@/providers/auth-provider";
import { loginSchema } from "./auth.schema";
import { requestLogin } from "./login-client";
import PasswordField from "./password-field";
import SessionLink from "./session-link";

const defaultValues = { email: "", password: "" };

export default function LoginForm({ returnTo = null }) {
  const { refreshSession } = useAuth();
  const lock = useRef(false);
  const [busy, setBusy] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);
  const {
    register,
    handleSubmit,
    reset,
    setError,
    clearErrors,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(loginSchema),
    defaultValues,
  });

  async function submit(values) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    clearErrors("root");
    let succeeded = false;
    try {
      await requestLogin(values);
      succeeded = true;
      reset();
      setAuthenticated(true);
      void refreshSession({ broadcast: true });
      // A full page load, as in SessionLink, which stays available below.
      if (returnTo) window.location.assign(returnTo);
    } catch (error) {
      if (error instanceof ApiError) {
        for (const field of Object.keys(defaultValues)) {
          if (Object.hasOwn(error.fieldErrors, field)) {
            setError(field, { type: "server", message: "Vui lòng kiểm tra lại thông tin." });
          }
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

  if (authenticated) {
    return (
      <div className="mt-6 grid gap-4">
        <p
          role="status"
          className="rounded-control bg-success-soft p-4 text-sm font-medium text-success"
        >
          Đăng nhập thành công.
        </p>
        {returnTo ? (
          <SessionLink href={returnTo} className="font-semibold text-primary underline">
            Tiếp tục đến trang yêu cầu
          </SessionLink>
        ) : (
          <p className="text-sm text-muted">Bạn có thể trở về cửa hàng để tiếp tục.</p>
        )}
      </div>
    );
  }

  return (
    <form
      method="post"
      action="/api/auth/login"
      noValidate
      onSubmit={(event) => handleSubmit(submit)(event)}
      className="mt-6"
    >
      <fieldset disabled={busy} className="grid min-w-0 gap-5">
        <legend className="sr-only">Thông tin đăng nhập</legend>
        <FormField label="Email" required error={errors.email?.message}>
          {(field) => (
            <Input {...register("email")} {...field} type="email" autoComplete="username" />
          )}
        </FormField>
        <PasswordField
          label="Mật khẩu"
          registration={register("password")}
          error={errors.password?.message}
          autoComplete="current-password"
        />
        <Link
          href="/forgot-password"
          className="inline-flex min-h-11 items-center justify-self-start text-sm font-medium text-primary underline"
        >
          Quên mật khẩu?
        </Link>
        {errors.root?.server && (
          <p
            role="alert"
            className="rounded-control bg-danger-soft p-3 text-sm break-words text-danger"
          >
            {errors.root.server.message}
          </p>
        )}
        <Button type="submit" size="lg" loading={busy} className="w-full">
          Đăng nhập
        </Button>
      </fieldset>
      <p className="mt-5 text-sm text-muted">
        Chưa có tài khoản?{" "}
        <Link href="/register" className="font-semibold text-primary underline">
          Đăng ký
        </Link>
      </p>
    </form>
  );
}
