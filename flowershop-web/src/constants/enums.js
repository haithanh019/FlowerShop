// Mirrors the explicit numeric values in FlowerShop.Domain/Enums.
export const ORDER_STATUS = Object.freeze({
  Pending: 0,
  Confirmed: 1,
  Preparing: 2,
  Shipping: 3,
  Delivered: 4,
  Cancelled: 5,
});
export const PAYMENT_METHOD = Object.freeze({
  Unknown: 0,
  CashOnDelivery: 1,
  BankTransfer: 2,
  VNPay: 3,
  MoMo: 4,
});
export const PAYMENT_STATUS = Object.freeze({
  Pending: 0,
  Processing: 1,
  Paid: 2,
  Failed: 3,
  Cancelled: 4,
  Refunded: 5,
  RefundPending: 6,
});
export const DISCOUNT_TYPE = Object.freeze({ Percentage: 1, FixedAmount: 2 });
export const VOUCHER_AVAILABILITY_STATUS = Object.freeze({
  Inactive: 0,
  Upcoming: 1,
  Available: 2,
  Expired: 3,
  Exhausted: 4,
});
export const VOUCHER_SORT_ORDER = Object.freeze({
  Newest: 0,
  Oldest: 1,
  CodeAscending: 2,
  CodeDescending: 3,
});
export const REVIEW_STATUS = Object.freeze({ Published: 0, Hidden: 1, Deleted: 2 });
export const NOTIFICATION_TYPE = Object.freeze({
  Unknown: 0,
  Order: 1,
  Payment: 2,
  Promotion: 3,
  System: 4,
});
export const NOTIFICATION_EVENT_KIND = Object.freeze({
  OrderPlaced: 1,
  OrderConfirmed: 2,
  OrderPreparing: 3,
  OrderShipping: 4,
  OrderDelivered: 5,
  OrderCancelled: 6,
  CodPaymentCollected: 7,
  PaymentReceived: 8,
  PaymentFailed: 9,
  RefundPending: 10,
  PaymentRefunded: 11,
});
export const USER_ROLE = Object.freeze({ Customer: 0, Admin: 1 });

export const DOMAIN_ENUMS = Object.freeze({
  OrderStatus: ORDER_STATUS,
  PaymentMethod: PAYMENT_METHOD,
  PaymentStatus: PAYMENT_STATUS,
  DiscountType: DISCOUNT_TYPE,
  VoucherAvailabilityStatus: VOUCHER_AVAILABILITY_STATUS,
  VoucherSortOrder: VOUCHER_SORT_ORDER,
  ReviewStatus: REVIEW_STATUS,
  NotificationType: NOTIFICATION_TYPE,
  NotificationEventKind: NOTIFICATION_EVENT_KIND,
  UserRole: USER_ROLE,
});

// JWT claims are strings, not Domain enum numbers. UI hints only.
export const JWT_ROLES = Object.freeze({ Customer: "Customer", Admin: "Admin" });
export const CHECKOUT_PAYMENT_METHODS = Object.freeze([
  PAYMENT_METHOD.CashOnDelivery,
  PAYMENT_METHOD.BankTransfer,
]);
