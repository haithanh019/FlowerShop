import AdminPage from "@/components/layouts/admin-page";
import NewProduct from "@/features/admin-products/new-product";
import { requireRouteRole } from "@/lib/auth/server-route-guard";

export const metadata = { title: "Thêm sản phẩm" };

export default async function NewProductPage() {
  const accountId = await requireRouteRole("/admin/products/new");
  return (
    <AdminPage title="Thêm sản phẩm">
      <NewProduct accountId={accountId} />
    </AdminPage>
  );
}
