import { z } from "zod";
import { isPhoneNumber } from "@/features/profile/profile.schema";

const requiredText = (label, max) =>
  z
    .string()
    .trim()
    .min(1, `Vui lòng nhập ${label}.`)
    .max(max, `Nội dung không được vượt quá ${max} ký tự.`);

// Limits match UserAddressUpsertDto. Whether the address is the default is a separate action.
export const addressSchema = z.strictObject({
  recipientName: requiredText("tên người nhận", 150).min(
    2,
    "Tên người nhận phải có ít nhất 2 ký tự.",
  ),
  recipientPhone: requiredText("số điện thoại người nhận", 20).refine(
    isPhoneNumber,
    "Số điện thoại không hợp lệ, ví dụ 0912 345 678.",
  ),
  addressLine: requiredText("số nhà, tên đường", 300),
  ward: requiredText("phường/xã", 100),
  district: requiredText("quận/huyện", 100),
  province: requiredText("tỉnh/thành phố", 100),
  countryCode: z
    .string()
    .trim()
    .regex(/^[A-Za-z]{2}$/, "Mã quốc gia gồm đúng 2 chữ cái, ví dụ VN.")
    .toUpperCase(),
  postalCode: z
    .string()
    .trim()
    .max(20, "Mã bưu chính không được vượt quá 20 ký tự.")
    .transform((value) => value || null),
});

export const ADDRESS_FIELDS = Object.freeze(Object.keys(addressSchema.shape));

export function toAddressFormValues(address = { countryCode: "VN" }) {
  return Object.fromEntries(ADDRESS_FIELDS.map((field) => [field, address[field] ?? ""]));
}
