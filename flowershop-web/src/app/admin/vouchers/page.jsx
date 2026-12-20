import AdminPage from "@/components/layouts/admin-page";
import ButtonLink from "@/components/ui/button-link";
import { DISCOUNT_TYPE, VOUCHER_AVAILABILITY_STATUS } from "@/constants/enums";
import VoucherList from "@/features/admin-vouchers/voucher-list";
import { requireRouteRole } from "@/lib/auth/server-route-guard";
import { parseChoice, parseText } from "@/utils/list-href";
import { parsePage } from "@/utils/pagination";

export const metadata = { title: "Quản lý voucher" };

export default async function AdminVouchersPage({ searchParams }) {
  const accountId = await requireRouteRole("/admin/vouchers");
  const { code, type, status, page } = await searchParams;
  return (
    <AdminPage
      title="Quản lý voucher"
      action={
        <ButtonLink prefetch={false} href="/admin/vouchers/new">
          Tạo mã giảm giá
        </ButtonLink>
      }
    >
      <VoucherList
        accountId={accountId}
        code={parseText(code, 50)}
        type={parseChoice(type, DISCOUNT_TYPE)}
        status={parseChoice(status, VOUCHER_AVAILABILITY_STATUS)}
        page={parsePage(page)}
      />
    </AdminPage>
  );
}
