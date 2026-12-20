import { ORDER_STATUS } from "@/constants/enums";
import { mapOrderItems, mapPrice } from "@/features/orders/order-dto";
import {
  ORDER_STATUS_LABELS,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_LABELS,
} from "@/features/orders/order-labels";
import { requestPrivateApi } from "@/lib/api/private-client";
import { isAmount, isGuid, isNonBlankString, isRecord } from "@/lib/odata/odata-dto";
import { privateQueryKey } from "@/lib/query/private-cache";
import { parseApiDateTime } from "@/utils/date-time";

export const ORDER_PAGE_SIZE = 10;

const isCount = (value) => Number.isSafeInteger(value) && value >= 0;
const isOptional = (value, labels) => value === null || Object.hasOwn(labels, value);

// Orders are stored in UTC, but this API sends the time without the "Z".
function mapUtc(value) {
  const utc =
    typeof value === "string" && !/(?:Z|[+-]\d{2}:\d{2})$/.test(value) ? `${value}Z` : value;
  parseApiDateTime(utc);
  return utc;
}

function mapOrderHeader(value) {
  if (
    !isRecord(value) ||
    !isGuid(value.orderId) ||
    !isNonBlankString(value.orderCode) ||
    !Object.hasOwn(ORDER_STATUS_LABELS, value.status)
  ) {
    throw new TypeError("Invalid order from the API");
  }
  return {
    id: value.orderId,
    code: value.orderCode,
    status: value.status,
    createdAt: mapUtc(value.createdAt),
  };
}

function mapOrderSummary(value) {
  const header = mapOrderHeader(value);
  if (!isCount(value.totalQuantity) || !isAmount(value.totalAmount)) {
    throw new TypeError("Invalid order summary from the API");
  }
  return Object.freeze({
    ...header,
    totalQuantity: value.totalQuantity,
    totalAmount: value.totalAmount,
  });
}

export function mapOrderPage(value) {
  if (!isRecord(value) || !Array.isArray(value.items) || !isCount(value.totalPages)) {
    throw new TypeError("Invalid order list from the API");
  }
  return Object.freeze({
    items: Object.freeze(value.items.map(mapOrderSummary)),
    totalPages: value.totalPages,
  });
}

export function mapOrderDetail(value) {
  const header = mapOrderHeader(value);
  const required = [
    value.recipientName,
    value.recipientPhone,
    value.shippingAddressLine,
    value.shippingWard,
    value.shippingDistrict,
    value.shippingProvince,
    value.shippingCountryCode,
  ];
  if (!required.every(isNonBlankString) || !Array.isArray(value.payments)) {
    throw new TypeError("Invalid order detail from the API");
  }
  // The Backend lists the latest payment first.
  const payment = value.payments[0] ?? null;
  if (
    payment !== null &&
    !(
      isRecord(payment) &&
      isOptional(payment.method, PAYMENT_METHOD_LABELS) &&
      isOptional(payment.status, PAYMENT_STATUS_LABELS)
    )
  ) {
    throw new TypeError("Invalid order payment from the API");
  }
  return Object.freeze({
    ...header,
    ...mapPrice(value),
    items: mapOrderItems(value.items),
    // The names used by AddressDetails. This is the address at the time of the order.
    address: Object.freeze({
      recipientName: value.recipientName,
      recipientPhone: value.recipientPhone,
      addressLine: value.shippingAddressLine,
      ward: value.shippingWard,
      district: value.shippingDistrict,
      province: value.shippingProvince,
      postalCode: value.shippingPostalCode ?? null,
      countryCode: value.shippingCountryCode,
    }),
    note: isNonBlankString(value.note) ? value.note : null,
    payment: payment && Object.freeze({ method: payment.method, status: payment.status }),
  });
}

// Display only: the Backend decides again, because the shop may confirm the order meanwhile.
export function canCancelOrder(order) {
  return order.status === ORDER_STATUS.Pending;
}

export function ordersKey(accountId) {
  return privateQueryKey(accountId, "orders");
}

export function getOrdersQueryOptions(accountId, page) {
  return {
    queryKey: [...ordersKey(accountId), "list", page],
    queryFn: async ({ signal }) =>
      mapOrderPage(
        await requestPrivateApi("orders.list", {
          accountId,
          query: { page, pageSize: ORDER_PAGE_SIZE },
          signal,
        }),
      ),
  };
}

export function getOrderQueryOptions(accountId, orderId) {
  return {
    queryKey: [...ordersKey(accountId), "detail", orderId],
    queryFn: async ({ signal }) =>
      mapOrderDetail(
        await requestPrivateApi("orders.detail", { accountId, params: { orderId }, signal }),
      ),
  };
}

export async function cancelOrder(accountId, orderId) {
  await requestPrivateApi("orders.cancel", { accountId, params: { orderId } });
}
