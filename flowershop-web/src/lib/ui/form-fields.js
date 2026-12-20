import { z } from "zod";

// Text inputs that hold numbers. Grouping such as 100.000 is refused, never guessed.
const numberText = (pattern, message) =>
  z
    .string()
    .trim()
    .refine((value) => value === "" || pattern.test(value), message)
    .transform((value) => (value === "" ? null : Number(value)));

export const optionalAmount = () =>
  numberText(/^\d{1,13}(?:\.\d{1,2})?$/, "Chỉ nhập số tiền, ví dụ 50000.");

export const optionalCount = () => numberText(/^\d{1,9}$/, "Chỉ nhập số nguyên, ví dụ 10.");

export const positive = (value) => value !== null && value > 0;

export const blankToNull = (max, message) =>
  z
    .string()
    .trim()
    .max(max, message)
    .transform((value) => value || null);

export const requiredText = (max, message) =>
  z.string().trim().min(1, message).max(max, `Không được vượt quá ${max} ký tự.`);

export const slugText = (max) =>
  requiredText(max, "Vui lòng nhập đường dẫn.").regex(
    /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
    "Chỉ dùng chữ thường không dấu, số và dấu gạch ngang, ví dụ bo-hong-do.",
  );
