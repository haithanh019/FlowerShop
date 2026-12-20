// Exact codes verified in the backend handoff, plus frontend-owned codes.
export const ERROR_CODES = Object.freeze({
  CART_EMPTY: "Giỏ hàng đang trống.",
  CART_PRODUCT_UNAVAILABLE: "Giỏ hàng có sản phẩm không còn bán. Vui lòng kiểm tra lại giỏ hàng.",
  SHIPPING_ADDRESS_NOT_FOUND: "Địa chỉ nhận hoa không còn tồn tại. Vui lòng chọn địa chỉ khác.",
  CHECKOUT_TOTAL_CHANGED: "Tổng tiền vừa thay đổi. Vui lòng xem lại trước khi đặt hàng.",
  CHECKOUT_VOUCHER_NOT_ENABLED: "Cửa hàng đang tạm ngừng nhận mã giảm giá.",
  VOUCHER_NOT_FOUND: "Không tìm thấy mã giảm giá này.",
  VOUCHER_INACTIVE: "Mã giảm giá đang tạm ngừng.",
  VOUCHER_NOT_STARTED: "Mã giảm giá chưa đến thời gian sử dụng.",
  VOUCHER_EXPIRED: "Mã giảm giá đã hết hạn.",
  VOUCHER_USAGE_LIMIT_REACHED: "Mã giảm giá đã hết lượt sử dụng.",
  VOUCHER_PER_USER_LIMIT_REACHED: "Bạn đã dùng hết số lượt của mã giảm giá này.",
  VOUCHER_MIN_ORDER_NOT_MET: "Đơn hàng chưa đạt giá trị tối thiểu của mã giảm giá.",
  VOUCHER_DISCOUNT_ZERO: "Mã giảm giá không làm giảm giá trị đơn hàng này.",
  CART_ITEM_NOT_FOUND: "Sản phẩm này không còn trong giỏ hàng.",
  PRODUCT_NOT_FOUND: "Sản phẩm này không còn tồn tại.",
  PRODUCT_INACTIVE: "Sản phẩm này đã ngừng bán.",
  ADDRESS_NOT_FOUND: "Địa chỉ này không còn tồn tại.",
  NOTIFICATION_NOT_FOUND: "Không tìm thấy thông báo.",
  REVIEW_ALREADY_EXISTS: "Bạn đã đánh giá sản phẩm trong lần mua này.",
  REVIEW_NOT_FOUND: "Đánh giá này không còn tồn tại.",
  REVIEW_NOT_EDITABLE: "Đánh giá này không còn chỉnh sửa được.",
  REVIEW_NOT_DELETABLE: "Đánh giá này không thể xóa.",
  ORDER_ITEM_NOT_FOUND: "Không tìm thấy sản phẩm đã mua.",
  ORDER_NOT_DELIVERED: "Bạn chỉ có thể đánh giá sau khi đơn hàng đã được giao.",
  COD_PAYMENT_NOT_SETTLED: "Cần ghi nhận đã thu tiền trước khi xác nhận đã giao.",
  COD_PAYMENT_NOT_SETTLEABLE: "Đơn hàng này không thể ghi nhận thu tiền.",
  ORDER_PAYMENT_STATE_INVALID: "Trạng thái thanh toán của đơn hàng không phù hợp.",
  ONLINE_PAYMENT_NOT_ENABLED: "Cửa hàng đang tạm ngừng nhận chuyển khoản online.",
  ONLINE_PAYMENT_AMOUNT_NOT_SUPPORTED:
    "Tổng tiền này không chuyển khoản online được. Vui lòng chọn tiền mặt khi nhận hoa.",
  ONLINE_PAYMENT_NOT_RECEIVED: "Đơn hàng chưa được thanh toán nên chưa thể xác nhận.",
  ONLINE_PAYMENT_ALREADY_RECEIVED: "Đơn hàng này đã được thanh toán.",
  ONLINE_PAYMENT_EXPIRED: "Đơn hàng đã hết thời gian thanh toán. Vui lòng đặt đơn mới.",
  PAYMENT_LINK_BUSY: "Trang thanh toán đang được chuẩn bị. Vui lòng thử lại sau một phút.",
  PAYMENT_NOT_REFUNDABLE: "Đơn hàng này không chờ hoàn tiền.",
  VOUCHER_CODE_EXISTS: "Mã giảm giá này đã tồn tại.",
  VOUCHER_TERMS_LOCKED:
    "Mã đã được dùng nên không thể đổi mức giảm, điều kiện hoặc thời gian bắt đầu.",
  VOUCHER_USAGE_INCONSISTENT:
    "Số lượt đã dùng của mã không khớp với đơn hàng. Vui lòng kiểm tra dữ liệu.",
  VOUCHER_USAGE_LIMIT_BELOW_USED_COUNT: "Tổng số lượt không được thấp hơn số lượt đã dùng.",
  VOUCHER_PER_USER_LIMIT_BELOW_USAGE: "Có khách hàng đã dùng nhiều hơn số lượt này.",
  INVALID_REVIEW_STATUS_TRANSITION:
    "Đánh giá đã thay đổi trạng thái nên không thể thực hiện thao tác này.",
  CATEGORY_NOT_FOUND: "Danh mục này không còn tồn tại.",
  CATEGORY_HAS_PRODUCTS: "Danh mục đang có sản phẩm nên không thể xóa.",
  CATEGORY_SLUG_EXISTS: "Đường dẫn này đã được danh mục khác sử dụng.",
  PRODUCT_SLUG_EXISTS: "Đường dẫn này đã được sản phẩm khác sử dụng.",
  PRODUCT_IMAGE_NOT_FOUND: "Hình ảnh này không còn tồn tại.",
  PRIMARY_IMAGE_CONFLICT: "Không thể đổi ảnh chính lúc này. Vui lòng thử lại.",
  STOCK_LIMIT_EXCEEDED: "Tồn kho vượt quá giới hạn cho phép.",
  ORDER_NOT_FOUND: "Không tìm thấy đơn hàng này.",
  INVALID_ORDER_STATUS_TRANSITION: "Đơn hàng đã được xử lý nên không thể thực hiện thao tác này.",
  PAYMENT_NOT_CANCELLABLE: "Đơn hàng đã được thanh toán nên không thể hủy.",
  ORDER_ALREADY_CANCELLED: "Đơn hàng đã được hủy.",
  INSUFFICIENT_STOCK: "Số lượng sản phẩm trong kho không đủ. Vui lòng kiểm tra lại giỏ hàng.",
  RESOURCE_LOCK_UNAVAILABLE: "Dữ liệu đang được xử lý. Vui lòng thử lại sau.",
  UNIQUE_CONSTRAINT_VIOLATION: "Dữ liệu đã tồn tại hoặc bị trùng lặp.",
  VALIDATION_FAILED: "Vui lòng kiểm tra lại thông tin đã nhập.",
  ODATA_QUERY_INVALID: "Điều kiện tìm kiếm hoặc lọc không hợp lệ.",
  INVALID_API_REQUEST: "Yêu cầu không hợp lệ.",
  AUTH_ORIGIN_REJECTED: "Yêu cầu không đến từ cửa hàng hợp lệ.",
  AUTH_BODY_TOO_LARGE: "Dữ liệu gửi lên vượt quá giới hạn.",
  SESSION_REQUIRED: "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.",
  ACCESS_DENIED: "Bạn không có quyền thực hiện thao tác này.",
  ACCOUNT_CHANGED: "Tài khoản đăng nhập đã thay đổi. Trang sẽ được tải lại.",
  ENDPOINT_NOT_AVAILABLE: "Không tìm thấy chức năng được yêu cầu.",
  METHOD_NOT_ALLOWED: "Thao tác này không được hỗ trợ.",
  INVALID_CREDENTIALS: "Email hoặc mật khẩu không chính xác.",
  EMAIL_ALREADY_REGISTERED: "Email này đã được đăng ký.",
  BACKEND_UNAVAILABLE: "Hệ thống đang gặp sự cố. Vui lòng thử lại sau.",
  BFF_UNAVAILABLE: "Dịch vụ tạm thời không khả dụng.",
  NETWORK_ERROR: "Không thể kết nối đến hệ thống. Vui lòng kiểm tra kết nối.",
  REQUEST_TIMEOUT: "Yêu cầu đã quá thời gian chờ. Vui lòng kiểm tra kết quả trước khi thử lại.",
  REQUEST_ABORTED: "Yêu cầu đã được hủy.",
  INVALID_UPSTREAM_STATUS: "Hệ thống trả về phản hồi không hợp lệ.",
  INVALID_JSON_RESPONSE: "Hệ thống trả về dữ liệu không hợp lệ.",
  UNEXPECTED_SUCCESS_STATUS: "Hệ thống trả về trạng thái không mong đợi.",
  INVALID_NEXT_LINK: "Không thể tải trang dữ liệu tiếp theo.",
  UNKNOWN_ERROR: "Đã xảy ra lỗi. Vui lòng thử lại sau.",
});

const STATUS_MESSAGES = Object.freeze({
  400: "Yêu cầu không hợp lệ. Vui lòng kiểm tra lại thông tin.",
  401: "Vui lòng đăng nhập để tiếp tục.",
  403: "Bạn không có quyền thực hiện thao tác này.",
  404: "Không tìm thấy dữ liệu được yêu cầu.",
  405: "Thao tác này không được hỗ trợ.",
  409: "Dữ liệu đã thay đổi hoặc xảy ra xung đột. Vui lòng kiểm tra lại.",
  429: "Bạn đã gửi quá nhiều yêu cầu. Vui lòng thử lại sau.",
});

// A code is trusted only for its documented HTTP status.
const BACKEND_CODE_STATUS = Object.freeze({
  CART_EMPTY: 409,
  CART_PRODUCT_UNAVAILABLE: 409,
  SHIPPING_ADDRESS_NOT_FOUND: 404,
  CHECKOUT_TOTAL_CHANGED: 409,
  CHECKOUT_VOUCHER_NOT_ENABLED: 409,
  VOUCHER_NOT_FOUND: 404,
  VOUCHER_INACTIVE: 409,
  VOUCHER_NOT_STARTED: 409,
  VOUCHER_EXPIRED: 409,
  VOUCHER_USAGE_LIMIT_REACHED: 409,
  VOUCHER_PER_USER_LIMIT_REACHED: 409,
  VOUCHER_MIN_ORDER_NOT_MET: 409,
  VOUCHER_DISCOUNT_ZERO: 409,
  CART_ITEM_NOT_FOUND: 404,
  PRODUCT_NOT_FOUND: 404,
  PRODUCT_INACTIVE: 409,
  ADDRESS_NOT_FOUND: 404,
  NOTIFICATION_NOT_FOUND: 404,
  REVIEW_ALREADY_EXISTS: 409,
  REVIEW_NOT_FOUND: 404,
  REVIEW_NOT_EDITABLE: 409,
  REVIEW_NOT_DELETABLE: 409,
  ORDER_ITEM_NOT_FOUND: 404,
  ORDER_NOT_DELIVERED: 409,
  COD_PAYMENT_NOT_SETTLED: 409,
  COD_PAYMENT_NOT_SETTLEABLE: 409,
  ORDER_PAYMENT_STATE_INVALID: 409,
  ONLINE_PAYMENT_NOT_ENABLED: 409,
  ONLINE_PAYMENT_AMOUNT_NOT_SUPPORTED: 409,
  ONLINE_PAYMENT_NOT_RECEIVED: 409,
  ONLINE_PAYMENT_ALREADY_RECEIVED: 409,
  ONLINE_PAYMENT_EXPIRED: 409,
  PAYMENT_LINK_BUSY: 409,
  PAYMENT_NOT_REFUNDABLE: 409,
  VOUCHER_CODE_EXISTS: 409,
  VOUCHER_TERMS_LOCKED: 409,
  VOUCHER_USAGE_INCONSISTENT: 409,
  VOUCHER_USAGE_LIMIT_BELOW_USED_COUNT: 409,
  VOUCHER_PER_USER_LIMIT_BELOW_USAGE: 409,
  INVALID_REVIEW_STATUS_TRANSITION: 409,
  CATEGORY_NOT_FOUND: 404,
  CATEGORY_HAS_PRODUCTS: 409,
  CATEGORY_SLUG_EXISTS: 409,
  PRODUCT_SLUG_EXISTS: 409,
  PRODUCT_IMAGE_NOT_FOUND: 404,
  PRIMARY_IMAGE_CONFLICT: 409,
  STOCK_LIMIT_EXCEEDED: 409,
  ORDER_NOT_FOUND: 404,
  INVALID_ORDER_STATUS_TRANSITION: 409,
  PAYMENT_NOT_CANCELLABLE: 409,
  ORDER_ALREADY_CANCELLED: 409,
  INSUFFICIENT_STOCK: 409,
  RESOURCE_LOCK_UNAVAILABLE: 409,
  UNIQUE_CONSTRAINT_VIOLATION: 409,
  EMAIL_ALREADY_REGISTERED: 409,
});

const BFF_CODE_STATUS = Object.freeze({
  ...BACKEND_CODE_STATUS,
  VALIDATION_FAILED: 400,
  ODATA_QUERY_INVALID: 400,
  INVALID_API_REQUEST: 400,
  AUTH_ORIGIN_REJECTED: 403,
  AUTH_BODY_TOO_LARGE: 413,
  SESSION_REQUIRED: 401,
  ACCESS_DENIED: 403,
  ACCOUNT_CHANGED: 409,
  ENDPOINT_NOT_AVAILABLE: 404,
  METHOD_NOT_ALLOWED: 405,
  INVALID_CREDENTIALS: 401,
  BACKEND_UNAVAILABLE: 502,
  BFF_UNAVAILABLE: 503,
  NETWORK_ERROR: 502,
  REQUEST_TIMEOUT: 504,
  REQUEST_ABORTED: 502,
  INVALID_UPSTREAM_STATUS: 502,
  INVALID_JSON_RESPONSE: 502,
  UNEXPECTED_SUCCESS_STATUS: 502,
  INVALID_NEXT_LINK: 502,
});

export function isKnownBackendCode(code, status) {
  return (
    typeof code === "string" &&
    Object.hasOwn(BACKEND_CODE_STATUS, code) &&
    BACKEND_CODE_STATUS[code] === status
  );
}

export function isKnownBffCode(code, status) {
  return (
    typeof code === "string" &&
    Object.hasOwn(BFF_CODE_STATUS, code) &&
    BFF_CODE_STATUS[code] === status
  );
}

export function getErrorMessage(code, status) {
  if (Object.hasOwn(ERROR_CODES, code)) return ERROR_CODES[code];
  if (Object.hasOwn(STATUS_MESSAGES, status)) return STATUS_MESSAGES[status];
  return status >= 500 ? ERROR_CODES.BACKEND_UNAVAILABLE : ERROR_CODES.UNKNOWN_ERROR;
}
