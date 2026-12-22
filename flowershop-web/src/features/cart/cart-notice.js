import { notify } from "@/lib/ui/notify";

// One place for the answer to every way of adding a product. A second one replaces the first.
export function notifyAddedToCart(productName, openCart) {
  notify("success", "Đã thêm vào giỏ hàng", {
    id: "cart",
    description: productName,
    action: { label: "Xem giỏ hàng", onClick: openCart },
  });
}
