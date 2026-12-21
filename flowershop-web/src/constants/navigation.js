export const STOREFRONT_LINKS = Object.freeze([
  Object.freeze({ href: "/", label: "Trang chủ" }),
  Object.freeze({ href: "/products", label: "Sản phẩm" }),
  Object.freeze({ href: "/categories", label: "Danh mục" }),
]);

export const ACCOUNT_LINKS = Object.freeze([
  Object.freeze({ href: "/login", label: "Đăng nhập" }),
  Object.freeze({ href: "/register", label: "Đăng ký" }),
]);

export const CUSTOMER_LINKS = Object.freeze([
  Object.freeze({ href: "/account", label: "Tài khoản khách hàng" }),
  Object.freeze({ href: "/orders", label: "Đơn hàng của tôi" }),
  Object.freeze({ href: "/reviews", label: "Đánh giá của tôi" }),
  Object.freeze({ href: "/notifications", label: "Thông báo" }),
  Object.freeze({ href: "/messages", label: "Nhắn tin" }),
]);

export const MOBILE_NAV_LINKS = Object.freeze([
  ...STOREFRONT_LINKS,
  Object.freeze({ href: "/cart", label: "Giỏ hàng" }),
]);

export const SUPPORT_LINKS = Object.freeze([
  Object.freeze({ href: "/support", label: "Hỗ trợ khách hàng" }),
  Object.freeze({ href: "/policies", label: "Chính sách cửa hàng" }),
]);
