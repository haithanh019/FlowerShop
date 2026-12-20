import { isAmount, isGuid, isNonBlankString, isRecord } from "@/lib/odata/odata-dto";

// Shared by the checkout result and the order pages.
export function mapPrice({ subtotal, shippingFee, discountAmount, totalAmount }) {
  if (![subtotal, shippingFee, discountAmount, totalAmount].every(isAmount)) {
    throw new TypeError("Invalid price from the API");
  }
  return { subtotal, shippingFee, discountAmount, totalAmount };
}

function mapOrderItem(value) {
  if (
    !isRecord(value) ||
    !isGuid(value.productId) ||
    !isNonBlankString(value.productName) ||
    !Number.isInteger(value.quantity) ||
    !isAmount(value.unitPrice) ||
    !isAmount(value.lineTotal)
  ) {
    throw new TypeError("Invalid order item from the API");
  }
  const { productId, productName, quantity, unitPrice, lineTotal } = value;
  return Object.freeze({ productId, productName, quantity, unitPrice, lineTotal });
}

export function mapOrderItems(value) {
  if (!Array.isArray(value)) throw new TypeError("Invalid order items from the API");
  return Object.freeze(value.map(mapOrderItem));
}
