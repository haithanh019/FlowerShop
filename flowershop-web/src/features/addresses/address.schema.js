import { z } from "zod";
import { DELIVERY_AREA, DELIVERY_PROVINCE } from "@/constants/shipping";
import { isDeliveryProvince } from "@/features/addresses/area-service";
import { isPhoneNumber } from "@/features/profile/profile.schema";

// The shop delivers in Vietnam only, so the country is neither asked nor shown for these addresses.
export const HOME_COUNTRY = "VN";

const requiredText = (label, max, verb = "nhập") =>
  z
    .string()
    .trim()
    .min(1, `Vui lòng ${verb} ${label}.`)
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
  ward: requiredText("phường/xã", 100, "chọn"),
  district: requiredText("quận/huyện", 100, "chọn"),
  province: requiredText("tỉnh/thành phố", 100, "chọn").refine(
    isDeliveryProvince,
    `Tiệm chỉ giao hàng trong ${DELIVERY_AREA}.`,
  ),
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

// An older address can be outside the area. It stays in the list but cannot receive an order.
export const isDeliverable = ({ province, countryCode }) =>
  countryCode === HOME_COUNTRY && isDeliveryProvince(province);

export const ADDRESS_FIELDS = Object.freeze(Object.keys(addressSchema.shape));

export function toAddressFormValues(
  address = { countryCode: HOME_COUNTRY, province: DELIVERY_PROVINCE },
) {
  return Object.fromEntries(ADDRESS_FIELDS.map((field) => [field, address[field] ?? ""]));
}
