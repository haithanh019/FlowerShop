"use client";

import { useRouter } from "next/navigation";
import ProductForm from "@/features/admin-products/product-form";

export default function NewProduct({ accountId }) {
  const router = useRouter();
  return (
    <ProductForm accountId={accountId} onSaved={(id) => router.replace(`/admin/products/${id}`)} />
  );
}
