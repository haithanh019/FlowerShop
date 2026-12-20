import { z } from "zod";
import { DISCOUNT_TYPE } from "@/constants/enums";
import { blankToNull, optionalAmount, optionalCount, positive } from "@/lib/ui/form-fields";
import { fromLocalInput, toLocalInput } from "@/utils/date-time";

// Same rules as CreateVoucherDto and VoucherTermsDto.
export const voucherSchema = z
  .object({
    code: z
      .string()
      .trim()
      .regex(/^[A-Za-z0-9_-]{1,50}$/, "Mã gồm 1 đến 50 chữ cái không dấu, số, dấu - hoặc _.")
      .toUpperCase(),
    description: blankToNull(500, "Mô tả không được vượt quá 500 ký tự."),
    discountType: z.coerce.number(),
    discountValue: optionalAmount().refine(positive, "Vui lòng nhập mức giảm lớn hơn 0."),
    minOrderAmount: optionalAmount().transform((value) => value ?? 0),
    maxDiscountAmount: optionalAmount().refine(
      (value) => value === null || value > 0,
      "Mức giảm tối đa phải lớn hơn 0.",
    ),
    usageLimit: optionalCount().refine((value) => value !== 0, "Số lượt phải lớn hơn 0."),
    perUserLimit: optionalCount().refine((value) => value !== 0, "Số lượt phải lớn hơn 0."),
    startAt: z.string().min(1, "Vui lòng chọn thời gian bắt đầu."),
    endAt: z.string().min(1, "Vui lòng chọn thời gian kết thúc."),
  })
  .refine(
    ({ discountType, discountValue }) =>
      discountType !== DISCOUNT_TYPE.Percentage || discountValue <= 100,
    { path: ["discountValue"], message: "Phần trăm giảm không được vượt quá 100." },
  )
  .refine(({ startAt, endAt }) => !startAt || !endAt || startAt < endAt, {
    path: ["endAt"],
    message: "Thời gian kết thúc phải sau thời gian bắt đầu.",
  });

export const VOUCHER_FIELDS = Object.freeze(Object.keys(voucherSchema.shape));

const NEW_VOUCHER = { discountType: DISCOUNT_TYPE.Percentage };

export function toVoucherFormValues(voucher = NEW_VOUCHER) {
  return {
    ...Object.fromEntries(VOUCHER_FIELDS.map((field) => [field, String(voucher[field] ?? "")])),
    startAt: voucher.startAt ? toLocalInput(voucher.startAt) : "",
    endAt: voucher.endAt ? toLocalInput(voucher.endAt) : "",
  };
}

// The field shows minutes only. An untouched time is sent exactly as it was stored, because the
// Backend refuses any change of the start time once a voucher has been used.
function toUtc(text, original) {
  return original && toLocalInput(original) === text ? original : fromLocalInput(text);
}

export function toVoucherRequest(values, voucher) {
  const { code, ...terms } = values;
  return {
    ...(!voucher && { code, isActive: true }),
    ...terms,
    maxDiscountAmount:
      terms.discountType === DISCOUNT_TYPE.Percentage ? terms.maxDiscountAmount : null,
    startAt: toUtc(terms.startAt, voucher?.startAt),
    endAt: toUtc(terms.endAt, voucher?.endAt),
  };
}
