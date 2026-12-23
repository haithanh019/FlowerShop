import { ORDER_STATUS, PAYMENT_METHOD, PAYMENT_STATUS } from "@/constants/enums";
import {
  isAwaitingPayment,
  mapOrderDetail,
  mapOrderSummary,
  ORDER_PAGE_SIZE,
} from "@/features/orders/order-service";
import { isCount, mapPage } from "@/lib/api/page-dto";
import { requestPrivateApi } from "@/lib/api/private-client";
import { isAmount, isNonBlankString, isRecord } from "@/lib/odata/odata-dto";
import { privateQueryKey } from "@/lib/query/private-cache";
import { formatDate } from "@/utils/date-time";

// Same steps as OrderStatusTransitionPolicy. The Backend checks every change again.
const NEXT_STEPS = Object.freeze({
  [ORDER_STATUS.Pending]: { status: ORDER_STATUS.Confirmed, label: "Xác nhận đơn" },
  [ORDER_STATUS.Confirmed]: { status: ORDER_STATUS.Preparing, label: "Bắt đầu chuẩn bị" },
  [ORDER_STATUS.Preparing]: { status: ORDER_STATUS.Shipping, label: "Bắt đầu giao hàng" },
  [ORDER_STATUS.Shipping]: { status: ORDER_STATUS.Delivered, label: "Xác nhận đã giao" },
});

// Cash is recorded while the order is on its way, and before it counts as delivered.
export function needsCodCollection({ status, payment }) {
  return (
    status === ORDER_STATUS.Shipping &&
    payment?.method === PAYMENT_METHOD.CashOnDelivery &&
    payment.status === PAYMENT_STATUS.Pending
  );
}

export function getNextStep(order) {
  if (needsCodCollection(order) || isAwaitingPayment(order)) return null;
  return NEXT_STEPS[order.status] ?? null;
}

export function needsRefund({ payment }) {
  return payment?.status === PAYMENT_STATUS.RefundPending;
}

export function canAdminCancel({ status }) {
  return status === ORDER_STATUS.Pending || status === ORDER_STATUS.Confirmed;
}

function mapAdminSummary(value) {
  const order = mapOrderSummary(value);
  if (!isNonBlankString(value.customerEmail) || !isNonBlankString(value.recipientName)) {
    throw new TypeError("Invalid admin order from the API");
  }
  const { customerEmail, recipientName } = value;
  return Object.freeze({ ...order, customerEmail, recipientName });
}

export function mapAdminOrder(value) {
  if (
    !isRecord(value) ||
    !isNonBlankString(value.customerEmail) ||
    !isAmount(value.onlineReceivedAmount)
  ) {
    throw new TypeError("Invalid admin order from the API");
  }
  return Object.freeze({
    customerEmail: value.customerEmail,
    receivedAmount: value.onlineReceivedAmount,
    order: mapOrderDetail(value.order),
  });
}

export function adminOrdersKey(accountId) {
  return privateQueryKey(accountId, "admin-orders");
}

export function getAdminOrdersQueryOptions(accountId, { status, paymentStatus, code, page }) {
  return {
    queryKey: [...adminOrdersKey(accountId), "list", { status, paymentStatus, code, page }],
    queryFn: async ({ signal }) =>
      mapPage(
        await requestPrivateApi("adminOrders.list", {
          accountId,
          query: {
            page,
            pageSize: ORDER_PAGE_SIZE,
            ...(status !== undefined && { status }),
            ...(paymentStatus !== undefined && { paymentStatus }),
            ...(code && { orderCodeKeyword: code }),
          },
          signal,
        }),
        mapAdminSummary,
      ),
  };
}

// filter: one status or one paymentStatus.
export function getOrderCountQueryOptions(accountId, filter) {
  return {
    queryKey: [...adminOrdersKey(accountId), "count", filter],
    queryFn: async ({ signal }) => {
      const query = { page: 1, pageSize: 1, ...filter };
      const data = await requestPrivateApi("adminOrders.list", { accountId, query, signal });
      if (!isCount(data?.totalCount)) throw new TypeError("Invalid list from the API");
      return data.totalCount;
    },
  };
}

function mapTotal(value) {
  if (!isRecord(value) || !isAmount(value.amount) || !isCount(value.orderCount)) {
    throw new TypeError("Invalid revenue from the API");
  }
  return { amount: value.amount, orderCount: value.orderCount };
}

// Money received and kept, by the day it was paid in Vietnam. days: the last 30, oldest first.
export function getRevenueQueryOptions(accountId) {
  return {
    queryKey: [...adminOrdersKey(accountId), "revenue"],
    queryFn: async ({ signal }) => {
      const data = await requestPrivateApi("adminOrders.revenue", { accountId, signal });
      if (!data?.days?.length) throw new TypeError("Invalid revenue from the API");
      return {
        today: mapTotal(data.today),
        last7Days: mapTotal(data.last7Days),
        thisMonth: mapTotal(data.thisMonth),
        days: data.days.map((day) => ({
          ...mapTotal(day),
          date: formatDate(`${day.date}T00:00:00+07:00`),
        })),
      };
    },
  };
}

export function getAdminOrderQueryOptions(accountId, orderId) {
  return {
    queryKey: [...adminOrdersKey(accountId), "detail", orderId],
    queryFn: async ({ signal }) =>
      mapAdminOrder(
        await requestPrivateApi("adminOrders.detail", { accountId, params: { orderId }, signal }),
      ),
  };
}

// action: updateStatus, confirmCod, cancel or confirmRefund. Only the first and last have a body.
export async function changeOrder(accountId, { action, orderId, body }) {
  await requestPrivateApi(`adminOrders.${action}`, {
    accountId,
    params: { orderId },
    body,
  });
}
