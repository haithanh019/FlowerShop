import { DOMAIN_ENUMS } from "./enums";

// Label keys mirror C# member names; numbers are resolved via the enum registry.
const labels = {
  OrderStatus: {
    Pending: "Chờ xác nhận",
    Confirmed: "Đã xác nhận",
    Preparing: "Đang chuẩn bị",
    Shipping: "Đang giao hàng",
    Delivered: "Đã giao hàng",
    Cancelled: "Đã hủy",
  },
  PaymentMethod: {
    Unknown: "Không xác định",
    CashOnDelivery: "Thanh toán khi nhận hàng (COD)",
    BankTransfer: "Chuyển khoản ngân hàng",
    VNPay: "VNPay",
    MoMo: "MoMo",
  },
  PaymentStatus: {
    Pending: "Chờ thanh toán",
    Processing: "Đang xử lý",
    Paid: "Đã thanh toán",
    Failed: "Thanh toán thất bại",
    Cancelled: "Đã hủy thanh toán",
    Refunded: "Đã hoàn tiền",
    RefundPending: "Đang chờ hoàn tiền",
  },
  DiscountType: { Percentage: "Phần trăm", FixedAmount: "Số tiền cố định" },
  VoucherAvailabilityStatus: {
    Inactive: "Ngừng hoạt động",
    Upcoming: "Sắp diễn ra",
    Available: "Có thể sử dụng",
    Expired: "Đã hết hạn",
    Exhausted: "Đã hết lượt sử dụng",
  },
  VoucherSortOrder: {
    Newest: "Mới nhất",
    Oldest: "Cũ nhất",
    CodeAscending: "Mã A–Z",
    CodeDescending: "Mã Z–A",
  },
  ReviewStatus: { Published: "Đã công khai", Hidden: "Đã ẩn", Deleted: "Đã xóa" },
  NotificationType: {
    Unknown: "Không xác định",
    Order: "Đơn hàng",
    Payment: "Thanh toán",
    Promotion: "Khuyến mãi",
    System: "Hệ thống",
  },
  NotificationEventKind: {
    OrderPlaced: "Đã đặt hàng",
    OrderConfirmed: "Đơn hàng đã xác nhận",
    OrderPreparing: "Đơn hàng đang chuẩn bị",
    OrderShipping: "Đơn hàng đang giao",
    OrderDelivered: "Đơn hàng đã giao",
    OrderCancelled: "Đơn hàng đã hủy",
    CodPaymentCollected: "Đã thu tiền COD",
    PaymentReceived: "Đã nhận thanh toán",
    PaymentFailed: "Thanh toán chưa hoàn tất",
    RefundPending: "Đang chờ hoàn tiền",
    PaymentRefunded: "Đã hoàn tiền",
  },
  UserRole: { Customer: "Khách hàng", Admin: "Quản trị viên" },
};

export function getEnumLabel(enumName, value) {
  if (
    typeof enumName !== "string" ||
    !Object.hasOwn(DOMAIN_ENUMS, enumName) ||
    !Number.isInteger(value)
  ) {
    return "Không xác định";
  }
  const member = Object.keys(DOMAIN_ENUMS[enumName]).find(
    (key) => DOMAIN_ENUMS[enumName][key] === value,
  );
  return member && Object.hasOwn(labels[enumName], member)
    ? labels[enumName][member]
    : "Không xác định";
}
