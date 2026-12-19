import { isHttpsUrl } from "@/features/products/product-image-service";
import { requestPrivateApi } from "@/lib/api/private-client";
import { isGuid, isNonBlankString, isRecord } from "@/lib/odata/odata-dto";
import { privateQueryKey } from "@/lib/query/private-cache";

// The Backend stores a 32-bit quantity; the real limit is the stock, which only it knows.
export const MAX_QUANTITY = 2147483647;

export function isQuantity(value) {
  return Number.isInteger(value) && value >= 1 && value <= MAX_QUANTITY;
}

const isAmount = (value) => typeof value === "number" && Number.isFinite(value) && value >= 0;

function mapCartItem(value) {
  if (
    !isRecord(value) ||
    !isGuid(value.id) ||
    !isGuid(value.productId) ||
    !isNonBlankString(value.productName) ||
    !isNonBlankString(value.productSlug) ||
    !isAmount(value.unitPrice) ||
    !isQuantity(value.quantity) ||
    !isAmount(value.lineTotal) ||
    typeof value.isAvailable !== "boolean"
  ) {
    throw new TypeError("Invalid cart item from the API");
  }
  return Object.freeze({
    id: value.id,
    productName: value.productName,
    productSlug: value.productSlug,
    // A bad image must not hide the cart; the decorative artwork is shown instead.
    imageUrl: isHttpsUrl(value.primaryImageUrl) ? value.primaryImageUrl : null,
    unitPrice: value.unitPrice,
    quantity: value.quantity,
    lineTotal: value.lineTotal,
    isAvailable: value.isAvailable,
  });
}

// Totals come from the Backend: the subtotal leaves out unavailable items.
export function mapCart(value) {
  if (
    !isRecord(value) ||
    !Array.isArray(value.items) ||
    !Number.isSafeInteger(value.totalQuantity) ||
    value.totalQuantity < 0 ||
    !isAmount(value.subtotal)
  ) {
    throw new TypeError("Invalid cart response from the API");
  }
  return Object.freeze({
    items: Object.freeze(value.items.map(mapCartItem)),
    totalQuantity: value.totalQuantity,
    subtotal: value.subtotal,
  });
}

export function getCartQueryOptions(accountId) {
  return {
    queryKey: privateQueryKey(accountId, "cart.get"),
    queryFn: async ({ signal }) =>
      mapCart(await requestPrivateApi("cart.get", { accountId, signal })),
  };
}

export async function addCartItem(accountId, { productId, quantity }) {
  await requestPrivateApi("cart.addItem", { accountId, body: { productId, quantity } });
}

export async function updateCartItem(accountId, { id, quantity }) {
  await requestPrivateApi("cart.updateItem", {
    accountId,
    params: { cartItemId: id },
    body: { quantity },
  });
}

export async function removeCartItem(accountId, id) {
  await requestPrivateApi("cart.removeItem", { accountId, params: { cartItemId: id } });
}
