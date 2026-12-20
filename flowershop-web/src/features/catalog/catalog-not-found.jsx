import EmptyState from "@/components/common/empty-state";
import ButtonLink from "@/components/ui/button-link";

function CatalogNotFound({ title, description, href, label }) {
  return (
    <EmptyState
      title={title}
      description={description}
      action={<ButtonLink href={href}>{label}</ButtonLink>}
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
