"use client";

import Link from "next/link";
import EmptyState from "@/components/common/empty-state";
import Pager from "@/components/common/pager";
import QueryState from "@/components/common/query-state";
import FilterForm from "@/components/forms/filter-form";
import FormField from "@/components/forms/form-field";
import Input from "@/components/ui/input";
import RowList from "@/components/ui/row-list";
import Select from "@/components/ui/select";
import { useAdminOrders } from "@/features/admin-orders/use-admin-orders";
import OrderStatusBadge from "@/features/orders/order-status-badge";
import { ORDER_STATUS_LABELS, PAYMENT_STATUS_LABELS } from "@/features/orders/order-labels";
import { formatCurrency } from "@/utils/currency";
import { formatDateTime } from "@/utils/date-time";
import { buildListHref } from "@/utils/list-href";

const PATH = "/admin/orders";

// A card on phones; on wide screens one line with the same places in every row.
function OrderRow({ order }) {
  return (
    <li className="relative grid grid-cols-2 items-center gap-x-4 gap-y-1 text-sm hover:bg-subtle lg:grid-cols-[8rem_minmax(0,1fr)_9rem_8rem_8rem] lg:py-3!">
      <h2 className="font-semibold wrap-anywhere text-foreground">
        <Link
          href={`${PATH}/${order.id}`}
          prefetch={false}
          className="after:absolute after:inset-0 hover:underline"
        >
          {order.code}
        </Link>
      </h2>
      <div className="justify-self-end lg:order-3 lg:justify-self-start">
        <OrderStatusBadge status={order.status} />
      </div>
      <p className="min-w-0 wrap-anywhere text-muted max-lg:col-span-2 lg:truncate">
        <span className="font-medium text-foreground">{order.recipientName}</span> ·{" "}
        {order.customerEmail}
      </p>
      <time dateTime={order.createdAt} className="text-muted lg:order-2">
        {formatDateTime(order.createdAt)}
      </time>
      <p className="justify-self-end font-semibold text-foreground lg:order-4">
        {formatCurrency(order.totalAmount)}
      </p>
    </li>
  );
}

export default function AdminOrderList({ accountId, status, payment, code, page }) {
  const query = useAdminOrders(accountId, { status, paymentStatus: payment, code, page });

  return (
    <>
      <FilterForm path={PATH} filters={{ status, payment, code }}>
        <FormField label="Trạng thái">
          {(field) => (
            <Select name="status" defaultValue={status ?? ""} {...field}>
              <option value="">Tất cả</option>
              {Object.entries(ORDER_STATUS_LABELS).map(([value, { label }]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </Select>
          )}
        </FormField>
        <FormField label="Thanh toán">
          {(field) => (
            <Select name="payment" defaultValue={payment ?? ""} {...field}>
              <option value="">Tất cả</option>
              {Object.entries(PAYMENT_STATUS_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </Select>
          )}
        </FormField>
        <FormField label="Mã đơn hàng">
          {(field) => <Input name="code" defaultValue={code} maxLength={40} {...field} />}
        </FormField>
      </FilterForm>
      <QueryState query={query} label="Đang tải đơn hàng...">
        {({ items, totalPages }) =>
          items.length ? (
            <>
              <RowList>
                {items.map((order) => (
                  <OrderRow key={order.id} order={order} />
                ))}
              </RowList>
              <Pager
                label="Phân trang đơn hàng"
                page={page}
                totalPages={totalPages}
                hrefFor={(target) => buildListHref(PATH, { status, payment, code, page: target })}
              />
            </>
          ) : (
            <EmptyState title="Không có đơn hàng phù hợp" description={null} />
          )
        }
      </QueryState>
    </>
  );
}
