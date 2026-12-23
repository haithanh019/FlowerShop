"use client";

import QueryState from "@/components/common/query-state";
import ImageManager from "@/features/admin-products/image-manager";
import ProductForm from "@/features/admin-products/product-form";
import StockForm from "@/features/admin-products/stock-form";
import { useAdminProduct } from "@/features/admin-products/use-admin-products";

function Section({ title, children }) {
  return (
    <section className="rounded-panel border border-border bg-surface p-4 sm:p-6">
      <h2 className="mb-3 text-lg font-semibold text-foreground">{title}</h2>
      {children}
    </section>
  );
}

export default function ProductEditor({ accountId, productId }) {
  const query = useAdminProduct(accountId, productId);
  return (
    <QueryState query={query} label="Đang tải sản phẩm...">
      {(product) => (
        <div className="grid gap-6">
          <ProductForm accountId={accountId} product={product} />
          <Section title="Tồn kho">
            <StockForm accountId={accountId} product={product} />
          </Section>
          <Section title="Hình ảnh">
            <ImageManager accountId={accountId} productId={productId} />
          </Section>
        </div>
      )}
    </QueryState>
  );
}
