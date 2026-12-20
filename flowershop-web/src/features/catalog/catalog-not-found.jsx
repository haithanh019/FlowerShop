import Link from "next/link";
import EmptyState from "@/components/common/empty-state";

function CatalogNotFound({ title, description, href, label }) {
  return (
    <EmptyState
      title={title}
      description={description}
      action={
        <Link
          href={href}
          className="inline-flex min-h-11 items-center rounded-control px-4 font-semibold text-primary underline underline-offset-4"
        >
          {label}
        </Link>
      }
    />
  );
}

export function ProductNotFound() {
  return (
    <CatalogNotFound
      title="Không tìm thấy sản phẩm"
      description="Sản phẩm bạn đang tìm không tồn tại hoặc đã ngừng kinh doanh."
      href="/products"
      label="Xem tất cả sản phẩm"
    />
  );
}

export function CategoryNotFound() {
  return (
    <CatalogNotFound
      title="Không tìm thấy danh mục"
      description="Danh mục bạn đang tìm kiếm không tồn tại hoặc đã được cập nhật."
      href="/categories"
      label="Quay lại danh mục"
    />
  );
}
