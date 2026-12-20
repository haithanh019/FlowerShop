"use client";

import EmptyState from "@/components/common/empty-state";
import Pager from "@/components/common/pager";
import QueryState from "@/components/common/query-state";
import FilterForm from "@/components/forms/filter-form";
import FormField from "@/components/forms/form-field";
import Input from "@/components/ui/input";
import Select from "@/components/ui/select";
import { useAdminOrders } from "@/features/admin-orders/use-admin-orders";
import RowList from "@/components/ui/row-list";
import OrderCard from "@/features/orders/order-card";
import { ORDER_STATUS_LABELS, PAYMENT_STATUS_LABELS } from "@/features/orders/order-labels";
import { buildListHref } from "@/utils/list-href";

const PATH = "/admin/orders";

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
                  <OrderCard key={order.id} order={order} href={`${PATH}/${order.id}`}>
                    <p className="text-sm wrap-anywhere text-muted">
                      {order.recipientName} · {order.customerEmail}
                    </p>
                  </OrderCard>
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
