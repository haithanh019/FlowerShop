import { z } from "zod";
import { blankToNull } from "@/lib/ui/form-fields";

// Same limits as ReviewInputPolicy in the Backend.
export const reviewSchema = z.object({
  rating: z.coerce
    .number()
    .int()
    .min(1, "Vui lòng chọn số sao.")
    .max(5, "Vui lòng chọn từ 1 đến 5 sao."),
  comment: blankToNull(2000, "Nhận xét không được vượt quá 2000 ký tự."),
});
