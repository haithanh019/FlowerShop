import { z } from "zod";
import { AUTH_LIMITS } from "@/features/auth/auth.constants";

// Same rule as the Backend for profile and recipient phone numbers.
export function isPhoneNumber(value) {
  return /^\+?[0-9][0-9 ().-]*$/.test(value) && value.replace(/\D/g, "").length >= 7;
}

export const profileSchema = z.strictObject({
  fullName: z
    .string()
    .trim()
    .min(1, "Vui lòng nhập họ và tên.")
    .min(AUTH_LIMITS.fullNameMin, "Họ và tên phải có ít nhất 2 ký tự.")
    .max(AUTH_LIMITS.fullNameMax, "Họ và tên không được vượt quá 150 ký tự."),
  phoneNumber: z
    .string()
    .trim()
    .max(20, "Số điện thoại không được vượt quá 20 ký tự.")
    .refine(
      (value) => !value || isPhoneNumber(value),
      "Số điện thoại không hợp lệ, ví dụ 0912 345 678.",
    )
    .transform((value) => value || null),
});
