import { z } from "zod";

import { AUTH_LIMITS } from "./auth.constants";

// Match the deliberately permissive .NET EmailAddressAttribute: one @,
// not at either end, and no embedded CR/LF. Backend remains authoritative.
function isEmailAddress(value) {
  const at = value.indexOf("@");
  return at > 0 && at === value.lastIndexOf("@") && at < value.length - 1 && !/[\r\n]/.test(value);
}

const email = z
  .string({ error: "Vui lòng nhập email." })
  .trim()
  .min(1, "Vui lòng nhập email.")
  .max(AUTH_LIMITS.emailMax, "Email không được vượt quá 256 ký tự.")
  .refine(isEmailAddress, "Email không hợp lệ.")
  .toLowerCase();

// trim is used only to check blank input, never to transform a password.
const password = z
  .string({ error: "Vui lòng nhập mật khẩu." })
  .refine((value) => value.trim().length > 0, "Vui lòng nhập mật khẩu.");

const newPassword = password
  .min(AUTH_LIMITS.passwordMin, "Mật khẩu phải có ít nhất 8 ký tự.")
  .max(AUTH_LIMITS.passwordMax, "Mật khẩu không được vượt quá 128 ký tự.");
const confirmPassword = z
  .string({ error: "Vui lòng xác nhận mật khẩu." })
  .refine((value) => value.trim().length > 0, "Vui lòng xác nhận mật khẩu.");
const samePassword = [
  (value) => value.password === value.confirmPassword,
  { path: ["confirmPassword"], message: "Mật khẩu xác nhận không khớp." },
];

// The code after # in a mailed link: 32 random bytes as base64url.
const code = z.string().regex(/^[A-Za-z0-9_-]{43}$/);

export const forgotPasswordSchema = z.strictObject({ email });
export const verifyEmailSchema = z.strictObject({ code });
export const resetPasswordSchema = z
  .strictObject({ code, password: newPassword, confirmPassword })
  .refine(...samePassword);

export const loginSchema = z.strictObject({ email, password });

export const registerSchema = z
  .strictObject({
    fullName: z
      .string({ error: "Vui lòng nhập họ và tên." })
      .trim()
      .min(AUTH_LIMITS.fullNameMin, "Họ và tên phải có ít nhất 2 ký tự.")
      .max(AUTH_LIMITS.fullNameMax, "Họ và tên không được vượt quá 150 ký tự."),
    email,
    password: newPassword,
    confirmPassword,
  })
  .refine(...samePassword);
