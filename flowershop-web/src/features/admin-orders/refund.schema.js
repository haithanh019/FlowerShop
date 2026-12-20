import { z } from "zod";

// Same limit as ConfirmRefundRequestDto in the Backend.
export const refundSchema = z.object({
  transactionReference: z
    .string()
    .trim()
    .min(1, "Vui lòng nhập mã giao dịch.")
    .max(100, "Mã giao dịch không được vượt quá 100 ký tự."),
});
