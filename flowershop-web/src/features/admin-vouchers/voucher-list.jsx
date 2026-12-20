"use client";

import Link from "next/link";
import ConfirmAction from "@/components/common/confirm-action";
import EmptyState from "@/components/common/empty-state";
import Pager from "@/components/common/pager";
import QueryState from "@/components/common/query-state";
import EnumOptions from "@/components/forms/enum-options";
import FilterForm from "@/components/forms/filter-form";
import FormField from "@/components/forms/form-field";
import Badge from "@/components/ui/badge";
import Input from "@/components/ui/input";
import RowList from "@/components/ui/row-list";
import Select from "@/components/ui/select";
import { getEnumLabel } from "@/constants/enum-labels";
import { VOUCHER_AVAILABILITY_STATUS } from "@/constants/enums";
import {
  useAdminVouchers,
  useSetVoucherActive,
} from "@/features/admin-vouchers/use-admin-vouchers";
import { describeVoucher } from "@/features/checkout/voucher-text";
import { formatDateTime } from "@/utils/date-time";
import { buildListHref } from "@/utils/list-href";

const PATH = "/admin/vouchers";
const VARIANTS = {
  [VOUCHER_AVAILABILITY_STATUS.Available]: "success",
  [VOUCHER_AVAILABILITY_STATUS.Upcoming]: "info",
};

export default function VoucherList({ accountId, page, ...filters }) {
  const query = useAdminVouchers(accountId, { ...filters, page });
  const { mutateAsync } = useSetVoucherActive(accountId);

  function renderVoucher(voucher) {
    const { id, code, isActive, usedCount, usageLimit } = voucher;
    return (
      <li key={id} className="grid gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-semibold wrap-anywhere text-foreground">
            <Link
              href={`${PATH}/${id}`}
              prefetch={false}
              className="tracking-wide text-primary hover:underline"
            >
              {code}
            </Link>
          </h2>
          <Badge variant={VARIANTS[voucher.status] ?? "neutral"}>
            {getEnumLabel("VoucherAvailabilityStatus", voucher.status)}
          </Badge>
        </div>
        <p className="text-sm text-foreground">{describeVoucher(voucher)}</p>
        <p className="text-sm text-muted">
          {formatDateTime(voucher.startAt)} đến {formatDateTime(voucher.endAt)} · Đã dùng{" "}
          {usedCount}
          {usageLimit !== null && `/${usageLimit}`} lượt
        </p>
        <div>
          <ConfirmAction
            key={String(isActive)}
            label={isActive ? "Tạm ngừng" : "Bật lại"}
            ariaLabel={`${isActive ? "Tạm ngừng" : "Bật lại"} mã ${code}`}
            variant="secondary"
            size="sm"
            title={isActive ? `Tạm ngừng mã ${code}?` : `Bật lại mã ${code}?`}
            description={
              isActive
                ? "Khách hàng không dùng được mã này cho đến khi bạn bật lại."
                : "Khách hàng dùng được mã nếu mã còn hạn và còn lượt."
            }
            successMessage="Đã cập nhật mã giảm giá."
            onConfirm={() => mutateAsync({ voucherId: id, isActive: !isActive })}
          />
        </div>
      </li>
    );
  }

  return (
    <>
      <FilterForm path={PATH} filters={filters}>
        <FormField label="Mã giảm giá">
          {(field) => <Input name="code" defaultValue={filters.code} maxLength={50} {...field} />}
        </FormField>
        <FormField label="Loại giảm">
          {(field) => (
            <Select name="type" defaultValue={filters.type ?? ""} {...field}>
              <option value="">Tất cả</option>
              <EnumOptions name="DiscountType" />
            </Select>
          )}
        </FormField>
        <FormField label="Trạng thái">
          {(field) => (
            <Select name="status" defaultValue={filters.status ?? ""} {...field}>
              <option value="">Tất cả</option>
              <EnumOptions name="VoucherAvailabilityStatus" />
            </Select>
          )}
        </FormField>
      </FilterForm>
      <QueryState query={query} label="Đang tải mã giảm giá...">
        {({ items, totalPages }) =>
          items.length ? (
            <>
              <RowList>{items.map(renderVoucher)}</RowList>
              <Pager
                label="Phân trang mã giảm giá"
                page={page}
                totalPages={totalPages}
                hrefFor={(target) => buildListHref(PATH, { ...filters, page: target })}
              />
            </>
          ) : (
            <EmptyState title="Không có mã giảm giá phù hợp" description={null} />
          )
        }
      </QueryState>
    </>
  );
}
