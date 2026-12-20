import { CHECKOUT_PAYMENT_METHODS, DISCOUNT_TYPE } from "@/constants/enums";
import { mapOrderItems, mapPrice } from "@/features/orders/order-dto";
import { ApiError } from "@/lib/api/api-error";
import { requestPrivateApi } from "@/lib/api/private-client";
import { isAmount, isGuid, isNonBlankString, isRecord } from "@/lib/odata/odata-dto";
import { privateQueryKey } from "@/lib/query/private-cache";
import { parseApiDateTime } from "@/utils/date-time";

export function mapQuote(value) {
  if (
    !isRecord(value) ||
    !(value.voucherCode === null || isNonBlankString(value.voucherCode)) ||
    !Array.isArray(value.paymentMethods)
  ) {
    throw new TypeError("Invalid quote from the API");
  }
  return Object.freeze({
    voucherCode: value.voucherCode,
    paymentMethods: CHECKOUT_PAYMENT_METHODS.filter((method) =>
      value.paymentMethods.includes(method),
    ),
    ...mapPrice(value),
  });
}

function mapVoucher(value) {
  if (
    !isRecord(value) ||
    !isNonBlankString(value.code) ||
    !Object.values(DISCOUNT_TYPE).includes(value.discountType) ||
    !isAmount(value.discountValue) ||
    !isAmount(value.minOrderAmount) ||
    !(value.maxDiscountAmount === null || isAmount(value.maxDiscountAmount))
  ) {
    throw new TypeError("Invalid voucher from the API");
  }
  parseApiDateTime(value.endAtUtc);
  const { code, discountType, discountValue, minOrderAmount, maxDiscountAmount, endAtUtc } = value;
  return Object.freeze({
    code,
    description: isNonBlankString(value.description) ? value.description : null,
    discountType,
    discountValue,
    minOrderAmount,
    maxDiscountAmount,
    endAtUtc,
  });
}

export function mapVoucherPage(value) {
  if (!isRecord(value) || !Array.isArray(value.items)) {
    throw new TypeError("Invalid voucher list from the API");
  }
  return Object.freeze(value.items.map(mapVoucher));
}

export function mapOrderResult(value) {
  if (!isRecord(value) || !isGuid(value.orderId) || !isNonBlankString(value.orderCode)) {
    throw new TypeError("Invalid checkout result from the API");
  }
  return Object.freeze({
    orderId: value.orderId,
    orderCode: value.orderCode,
    items: mapOrderItems(value.items),
    ...mapPrice(value),
  });
}

// 50 is the largest page the Backend accepts. Any other valid code can still be typed.
export function getVouchersQueryOptions(accountId) {
  return {
    queryKey: privateQueryKey(accountId, "vouchers.available"),
    queryFn: async ({ signal }) =>
      mapVoucherPage(
        await requestPrivateApi("vouchers.available", {
          accountId,
          query: { page: 1, pageSize: 50 },
          signal,
        }),
      ),
  };
}

// The amounts of the current cart. voucherCode is null without a voucher.
export async function requestQuote(accountId, voucherCode, signal) {
  return mapQuote(
    await requestPrivateApi("orders.quote", { accountId, body: { voucherCode }, signal }),
  );
}

// The subtotal is part of the key, so a changed cart asks for a new quote.
export function getQuoteQueryOptions(accountId, subtotal) {
  return {
    queryKey: [...privateQueryKey(accountId, "orders.quote"), subtotal],
    queryFn: ({ signal }) => requestQuote(accountId, null, signal),
  };
}

export async function placeOrder(accountId, body) {
  return mapOrderResult(await requestPrivateApi("orders.checkout", { accountId, body }));
}

// The Backend refused the request, so no order exists for it.
export function isOrderRefused(error) {
  return error instanceof ApiError && [400, 404, 409].includes(error.status);
}

// No usable answer arrived (timeout, lost connection, server error): the order may exist.
export function isOrderUncertain(error) {
  return !(error instanceof ApiError && error.status >= 400 && error.status < 500);
}
