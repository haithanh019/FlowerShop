export const ADMIN_LINKS = Object.freeze([
  Object.freeze({ href: "/admin", label: "Tổng quan", icon: "home" }),
  Object.freeze({
    href: "/admin/categories",
    label: "Danh mục",
    icon: "grid",
    description: "Thêm, sửa và xóa nhóm sản phẩm.",
  }),
  Object.freeze({
    href: "/admin/products",
    label: "Sản phẩm",
    icon: "flower",
    description: "Thông tin, giá bán, tồn kho và hình ảnh.",
  }),
  Object.freeze({
    href: "/admin/orders",
    label: "Đơn hàng",
    icon: "box",
    description: "Xác nhận, giao hàng, thu tiền COD và hủy đơn.",
  }),
  Object.freeze({
    href: "/admin/vouchers",
    label: "Voucher",
    icon: "tag",
    description: "Tạo mã giảm giá, đặt điều kiện và bật tắt mã.",
  }),
  Object.freeze({
    href: "/admin/reviews",
    label: "Đánh giá",
    icon: "star",
    description: "Ẩn hoặc hiển thị lại đánh giá của khách.",
  }),
  Object.freeze({
    href: "/admin/messages",
    label: "Tin nhắn",
    icon: "chat",
    description: "Trả lời câu hỏi của khách hàng.",
  }),
]);
