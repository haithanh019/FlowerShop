import { ORDER_STATUS, PAYMENT_METHOD, PAYMENT_STATUS } from "@/constants/enums";

export const ORDER_STATUS_LABELS = Object.freeze({
  [ORDER_STATUS.Pending]: { label: "Chờ xác nhận", variant: "warning" },
  [ORDER_STATUS.Confirmed]: { label: "Đã xác nhận", variant: "info" },
  [ORDER_STATUS.Preparing]: { label: "Đang chuẩn bị", variant: "info" },
  [ORDER_STATUS.Shipping]: { label: "Đang giao", variant: "info" },
  [ORDER_STATUS.Delivered]: { label: "Đã giao", variant: "success" },
  [ORDER_STATUS.Cancelled]: { label: "Đã hủy", variant: "neutral" },
});

// What the customer waits for while the order is on its way.
export const ORDER_PROGRESS_TEXT = Object.freeze({
  [ORDER_STATUS.Pending]: "Tiệm sẽ sớm xác nhận đơn của bạn",
  [ORDER_STATUS.Confirmed]: "Tiệm đã nhận đơn của bạn",
  [ORDER_STATUS.Preparing]: "Tiệm đang chuẩn bị hàng",
  [ORDER_STATUS.Shipping]: "Tiệm đang giao hàng tới bạn",
});

export const PAYMENT_METHOD_LABELS = Object.freeze({
  [PAYMENT_METHOD.Unknown]: "Chưa xác định",
  [PAYMENT_METHOD.CashOnDelivery]: "Tiền mặt khi nhận hàng (COD)",
  [PAYMENT_METHOD.BankTransfer]: "Chuyển khoản ngân hàng",
  [PAYMENT_METHOD.VNPay]: "VNPay",
  [PAYMENT_METHOD.MoMo]: "MoMo",
});

export const PAYMENT_STATUS_LABELS = Object.freeze({
  [PAYMENT_STATUS.Pending]: "Chưa thanh toán",
  [PAYMENT_STATUS.Processing]: "Đang xử lý",
  [PAYMENT_STATUS.Paid]: "Đã thanh toán",
  [PAYMENT_STATUS.Failed]: "Thanh toán thất bại",
  [PAYMENT_STATUS.Cancelled]: "Đã hủy thanh toán",
  [PAYMENT_STATUS.Refunded]: "Đã hoàn tiền",
  [PAYMENT_STATUS.RefundPending]: "Đang chờ hoàn tiền",
});
