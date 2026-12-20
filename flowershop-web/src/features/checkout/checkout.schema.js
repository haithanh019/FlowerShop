import { z } from "zod";

// Same limits as CheckoutRequestDto and VoucherInputPolicy in the Backend.
export const checkoutSchema = z.object({
  note: z.string().trim().max(1000, "Ghi chú không được vượt quá 1000 ký tự."),
  voucherCode: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9_-]{0,50}$/, "Mã chỉ gồm chữ không dấu, số, dấu - và _, tối đa 50 ký tự."),
});
