"use client";

import EmptyState from "@/components/common/empty-state";
import Pager from "@/components/common/pager";
import QueryState from "@/components/common/query-state";
import ButtonLink from "@/components/ui/button-link";
import ChipRow from "@/components/ui/chip-row";
import CustomerOrderCard from "@/features/orders/customer-order-card";
import { ORDER_STATUS_LABELS } from "@/features/orders/order-labels";
import { useOrders } from "@/features/orders/use-orders";
import { buildListHref } from "@/utils/list-href";

const PATH = "/orders";

const STATUS_FILTERS = [
  [undefined, "Tất cả"],
  ...Object.entries(ORDER_STATUS_LABELS).map(([value, { label }]) => [Number(value), label]),
];

function NoOrders({ page, status }) {
  if (page > 1 || status !== undefined) {
    return (
      <EmptyState
        icon="box"
        title={page > 1 ? "Trang này không có đơn hàng" : "Không có đơn hàng nào"}
        description={null}
        action={
          <ButtonLink
            href={buildListHref(PATH, { status: page > 1 ? status : undefined })}
            prefetch={false}
            variant="secondary"
          >
            {page > 1 ? "Về trang đầu" : "Xem tất cả đơn hàng"}
          </ButtonLink>
        }
      />
    );
  }
  return (
    <EmptyState
      icon="box"
      title="Chưa có đơn hàng"
      description="Các đơn bạn đặt sẽ hiển thị tại đây."
      action={<ButtonLink href="/products">Xem sản phẩm</ButtonLink>}
    />
  );
}

export default function OrderList({ accountId, page, status }) {
  const query = useOrders(accountId, { page, status });

  return (
    <>
      <ChipRow
        label="Lọc đơn hàng"
        items={STATUS_FILTERS.map(([value, label]) => ({
          href: buildListHref(PATH, { status: value }),
          label,
          active: value === status,
        }))}
      />
      <QueryState query={query} label="Đang tải đơn hàng...">
        {({ items, totalPages }) =>
          items.length ? (
            <>
              <ul aria-label="Đơn hàng" className="animate-appear divide-y divide-border">
                {items.map((order) => (
                  <CustomerOrderCard key={order.id} accountId={accountId} order={order} />
                ))}
              </ul>
              <Pager
                label="Phân trang đơn hàng"
                page={page}
                totalPages={totalPages}
                hrefFor={(target) => buildListHref(PATH, { status, page: target })}
              />
            </>
          ) : (
            <NoOrders page={page} status={status} />
          )
        }
      </QueryState>
    </>
  );
}
