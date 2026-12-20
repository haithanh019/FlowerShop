export const ADMIN_LINKS = Object.freeze([
  Object.freeze({ href: "/admin", label: "Tổng quan" }),
  Object.freeze({
    href: "/admin/categories",
    label: "Danh mục",
    description: "Thêm, sửa và xóa nhóm sản phẩm.",
  }),
  Object.freeze({
    href: "/admin/products",
    label: "Sản phẩm",
    description: "Thông tin, giá bán, tồn kho và hình ảnh.",
  }),
  Object.freeze({
    href: "/admin/orders",
    label: "Đơn hàng",
    description: "Xác nhận, giao hàng, thu tiền COD và hủy đơn.",
  }),
  Object.freeze({
    href: "/admin/vouchers",
    label: "Voucher",
    description: "Tạo mã giảm giá, đặt điều kiện và bật tắt mã.",
  }),
  Object.freeze({
    href: "/admin/reviews",
    label: "Đánh giá",
    description: "Ẩn hoặc hiển thị lại đánh giá của khách.",
  }),
]);
