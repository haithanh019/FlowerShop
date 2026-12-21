import Link from "next/link";
import Icon from "@/components/ui/icon";

const SHORTCUTS = [
  ["Tất cả sản phẩm", "/products", "flower"],
  ["Danh mục", "/categories", "grid"],
  ["Giá tốt", "/products?sort=price-asc", "tag"],
  ["Đánh giá cao", "/products?sort=rating-desc", "star"],
  ["Đơn hàng", "/orders", "box"],
  ["Hỗ trợ", "/support", "help"],
];

export default function HomeShortcuts() {
  return (
    <nav aria-label="Lối tắt" className="rounded-control bg-surface px-2 py-4">
      <ul className="grid grid-cols-3 gap-y-3 sm:grid-cols-6">
        {SHORTCUTS.map(([label, href, icon]) => (
          <li key={href}>
            <Link
              href={href}
              // The order page asks for a sign-in, so it is only opened on a press.
              prefetch={href === "/orders" ? false : undefined}
              className="group grid justify-items-center gap-2 rounded-control py-1 text-center text-sm text-foreground hover:text-primary"
            >
              <span className="grid size-12 place-items-center rounded-2xl border border-border bg-blush text-primary transition-transform motion-safe:group-hover:-translate-y-1">
                <Icon name={icon} className="size-6" />
              </span>
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
