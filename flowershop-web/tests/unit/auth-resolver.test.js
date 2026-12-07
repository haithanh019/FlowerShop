// @vitest-environment node
import { expect, it } from "vitest";
import { zodResolver } from "@hookform/resolvers/zod";
import { loginSchema, registerSchema } from "@/features/auth/auth.schema";

const options = { criteriaMode: "firstError", fields: {}, shouldUseNativeValidation: false };

it("passes normalized login values through the form resolver", async () => {
  const result = await zodResolver(loginSchema)(
    { email: " A@B ", password: " x " },
    undefined,
    options,
  );
  expect(result).toEqual({ values: { email: "a@b", password: " x " }, errors: {} });
});

it("exposes the password confirmation error to React Hook Form", async () => {
  const result = await zodResolver(registerSchema)(
    { fullName: "AB", email: "a@b", password: "12345678", confirmPassword: "12345679" },
    undefined,
    options,
  );
  expect(result.values).toEqual({});
  expect(result.errors.confirmPassword.message).toBe("Mật khẩu xác nhận không khớp.");
});
