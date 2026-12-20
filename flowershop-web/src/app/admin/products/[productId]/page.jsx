import { notFound } from "next/navigation";
import AdminPage from "@/components/layouts/admin-page";
import ProductEditor from "@/features/admin-products/product-editor";
import { detailPath } from "@/lib/auth/route-access";
import { requireRouteRole } from "@/lib/auth/server-route-guard";

export const metadata = { title: "Sửa sản phẩm" };

export default async function EditProductPage({ params }) {
  const { productId } = await params;
  const path = detailPath("/admin/products", productId);
  if (!path) notFound();
  const accountId = await requireRouteRole(path);
  return (
    <AdminPage title="Sửa sản phẩm">
      <ProductEditor accountId={accountId} productId={productId} />
    </AdminPage>
  );
}
