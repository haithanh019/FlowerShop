import AdminPage from "@/components/layouts/admin-page";
import ButtonLink from "@/components/ui/button-link";
import AdminProductList from "@/features/admin-products/admin-product-list";
import { PRODUCT_MAX_PAGE } from "@/features/products/product-service";
import { requireRouteRole } from "@/lib/auth/server-route-guard";
import { isGuid } from "@/lib/odata/odata-dto";
import { parseChoice, parseText } from "@/utils/list-href";
import { parsePage } from "@/utils/pagination";

export const metadata = { title: "Quản lý sản phẩm" };

export default async function AdminProductsPage({ searchParams }) {
  const accountId = await requireRouteRole("/admin/products");
  const { search, active, category, page } = await searchParams;
  return (
    <AdminPage
      title="Quản lý sản phẩm"
      action={
        <ButtonLink prefetch={false} href="/admin/products/new">
          Thêm sản phẩm
        </ButtonLink>
      }
    >
      <AdminProductList
        accountId={accountId}
        search={parseText(search, 200)}
        active={parseChoice(active, [true, false])}
        category={isGuid(category) ? category : undefined}
        page={Math.min(parsePage(page), PRODUCT_MAX_PAGE)}
      />
    </AdminPage>
  );
}
