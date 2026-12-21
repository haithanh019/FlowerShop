"use client";

import { useEffect, useSyncExternalStore } from "react";
import PanelSection from "@/components/common/panel-section";
import Button from "@/components/ui/button";
import ProductRow from "@/features/products/product-row";
import {
  addRecentProduct,
  clearRecentProducts,
  parseRecentProducts,
  readRecentProducts,
  subscribeRecentProducts,
} from "@/features/products/recent-products";
import { useProductsById } from "@/features/products/use-products";

const COUNT = 6;

// currentId is the open product: it joins the list but is not offered on its own page.
export default function RecentlyViewed({ currentId, className }) {
  const stored = useSyncExternalStore(subscribeRecentProducts, readRecentProducts, () => null);
  const ids = parseRecentProducts(stored)
    .filter((id) => id !== currentId)
    .slice(0, COUNT);
  // A product that is no longer sold cannot be read and is left out.
  const products = useProductsById(ids)
    .filter(({ isError }) => !isError)
    .map(({ data }) => data ?? null);

  useEffect(() => {
    if (currentId) addRecentProduct(currentId);
  }, [currentId]);

  if (!products.length) return null;
  return (
    <PanelSection
      id="recently-viewed-title"
      title="Sản phẩm vừa xem"
      className={className}
      action={
        <Button variant="ghost" size="sm" className="-mr-4" onClick={clearRecentProducts}>
          Xóa danh sách
        </Button>
      }
    >
      <ProductRow products={products} />
    </PanelSection>
  );
}
