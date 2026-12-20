import { DISCOUNT_TYPE } from "@/constants/enums";
import { ApiError } from "@/lib/api/api-error";
import { requestPrivateApi } from "@/lib/api/private-client";
import { isGuid, isNonBlankString, isRecord } from "@/lib/odata/odata-dto";
import { privateQueryKey } from "@/lib/query/private-cache";
import { parseApiDateTime } from "@/utils/date-time";

const isAmount = (value) => typeof value === "number" && Number.isFinite(value) && value >= 0;

function mapPrice(value) {
  const { subtotal, shippingFee, discountAmount, totalAmount } = value;
  if (![subtotal, shippingFee, discountAmount, totalAmount].every(isAmount)) {
    throw new TypeError("Invalid price from the API");
  }
  return { subtotal, shippingFee, discountAmount, totalAmount };
}

export function mapVoucherQuote(value) {
  if (!isRecord(value) || !isNonBlankString(value.voucherCode)) {
    throw new TypeError("Invalid voucher quote from the API");
  }
  return Object.freeze({ voucherCode: value.voucherCode, ...mapPrice(value) });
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
  if (
    !isRecord(value) ||
    !isGuid(value.orderId) ||
    !isNonBlankString(value.orderCode) ||
    !Array.isArray(value.items) ||
    !value.items.every(
      (item) =>
        isRecord(item) &&
        isGuid(item.productId) &&
        isNonBlankString(item.productName) &&
        Number.isInteger(item.quantity) &&
        isAmount(item.lineTotal),
    )
  ) {
    throw new TypeError("Invalid checkout result from the API");
  }
  return Object.freeze({
    orderCode: value.orderCode,
    items: value.items.map(({ productId, productName, quantity, lineTotal }) => ({
      productId,
      productName,
      quantity,
      lineTotal,
    })),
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

export async function previewVoucher(accountId, voucherCode) {
  return mapVoucherQuote(
    await requestPrivateApi("vouchers.preview", { accountId, body: { voucherCode } }),
  );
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
