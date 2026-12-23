import { ORDER_STATUS, PAYMENT_METHOD, PAYMENT_STATUS } from "@/constants/enums";
import { mapOrderItems, mapPrice } from "@/features/orders/order-dto";
import {
  ORDER_STATUS_LABELS,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_LABELS,
} from "@/features/orders/order-labels";
import { isCount, mapPage } from "@/lib/api/page-dto";
import { requestPrivateApi } from "@/lib/api/private-client";
import { isAmount, isGuid, isNonBlankString, isRecord } from "@/lib/odata/odata-dto";
import { privateQueryKey } from "@/lib/query/private-cache";
import { parseApiDateTime } from "@/utils/date-time";
import { shortenOrderCodes } from "@/utils/order-code";

export const ORDER_PAGE_SIZE = 10;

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
    code: shortenOrderCodes(value.orderCode),
    status: value.status,
    createdAt: mapUtc(value.createdAt),
  };
}

export function mapOrderSummary(value) {
  const header = mapOrderHeader(value);
  if (!isCount(value.totalQuantity) || !isAmount(value.totalAmount)) {
    throw new TypeError("Invalid order summary from the API");
  }
  return Object.freeze({
    ...header,
    totalQuantity: value.totalQuantity,
    totalAmount: value.totalAmount,
    payment: { method: value.paymentMethod ?? null, status: value.paymentStatus ?? null },
    // The product that stands for the order. Only the customer's list has it.
    productId: isGuid(value.firstProductId) ? value.firstProductId : null,
    productName: isNonBlankString(value.firstProductName) ? value.firstProductName : null,
    productCount: isCount(value.productCount) ? value.productCount : 0,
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
    payment:
      payment &&
      Object.freeze({
        method: payment.method,
        status: payment.status,
        expiresAt: payment.expiresAt ? mapUtc(payment.expiresAt) : null,
        refundedAt: payment.refundedAt ? mapUtc(payment.refundedAt) : null,
        refundReference: payment.refundReference ?? null,
      }),
  });
}

// Display only: the Backend decides again, because the shop may confirm the order meanwhile.
export function canCancelOrder(order) {
  return order.status === ORDER_STATUS.Pending;
}

export function isAwaitingPayment({ status, payment }) {
  return (
    status === ORDER_STATUS.Pending &&
    payment?.method === PAYMENT_METHOD.BankTransfer &&
    payment.status === PAYMENT_STATUS.Pending
  );
}

export function ordersKey(accountId) {
  return privateQueryKey(accountId, "orders");
}

export function getOrdersQueryOptions(accountId, { page, status }) {
  return {
    queryKey: [...ordersKey(accountId), "list", status ?? null, page],
    queryFn: async ({ signal }) =>
      mapPage(
        await requestPrivateApi("orders.list", {
          accountId,
          query: { page, pageSize: ORDER_PAGE_SIZE, ...(status !== undefined && { status }) },
          signal,
        }),
        mapOrderSummary,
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

// Asks the Backend to ask the gateway. Arriving here from the payment page proves nothing.
export async function refreshPayment(accountId, orderId, signal) {
  const data = await requestPrivateApi("orders.refreshPayment", {
    accountId,
    params: { orderId },
    signal,
  });
  if (!isRecord(data) || !Object.hasOwn(PAYMENT_STATUS_LABELS, data.paymentStatus)) {
    throw new TypeError("Invalid payment state from the API");
  }
  return data.paymentStatus;
}

// The address of the gateway page where the customer pays.
export async function openPayment(accountId, orderId) {
  const data = await requestPrivateApi("orders.openPayment", { accountId, params: { orderId } });
  if (!isRecord(data) || !/^https:\/\//.test(data.checkoutUrl)) {
    throw new TypeError("Invalid payment link from the API");
  }
  return data.checkoutUrl;
}

export async function cancelOrder(accountId, orderId) {
  await requestPrivateApi("orders.cancel", { accountId, params: { orderId } });
}
