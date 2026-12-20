import { DISCOUNT_TYPE } from "@/constants/enums";
import { formatCurrency } from "@/utils/currency";

export function describeVoucher({
  discountType,
  discountValue,
  maxDiscountAmount,
  minOrderAmount,
}) {
  return [
    discountType === DISCOUNT_TYPE.Percentage
      ? `Giảm ${discountValue}%`
      : `Giảm ${formatCurrency(discountValue)}`,
    maxDiscountAmount !== null && `tối đa ${formatCurrency(maxDiscountAmount)}`,
    minOrderAmount > 0 && `cho đơn từ ${formatCurrency(minOrderAmount)}`,
  ]
    .filter(Boolean)
    .join(", ");
}
