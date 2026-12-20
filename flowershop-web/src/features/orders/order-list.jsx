"use client";

import EmptyState from "@/components/common/empty-state";
import Pager from "@/components/common/pager";
import QueryState from "@/components/common/query-state";
import ButtonLink from "@/components/ui/button-link";
import RowList from "@/components/ui/row-list";
import OrderCard from "@/features/orders/order-card";
import { useOrders } from "@/features/orders/use-orders";
import { buildListHref } from "@/utils/list-href";

export default function OrderList({ accountId, page }) {
  const query = useOrders(accountId, page);

  return (
    <QueryState query={query} label="Đang tải đơn hàng...">
      {({ items, totalPages }) =>
        items.length ? (
          <>
            <RowList>
              {items.map((order) => (
                <OrderCard key={order.id} order={order} href={`/orders/${order.id}`} />
              ))}
            </RowList>
            <Pager
              label="Phân trang đơn hàng"
              page={page}
              totalPages={totalPages}
              hrefFor={(target) => buildListHref("/orders", { page: target })}
            />
          </>
        ) : (
          <EmptyState
            icon="box"
            title={page > 1 ? "Trang này không có đơn hàng" : "Chưa có đơn hàng"}
            description={page > 1 ? undefined : "Các đơn bạn đặt sẽ hiển thị tại đây."}
            action={
              <ButtonLink
                href={page > 1 ? "/orders" : "/products"}
                prefetch={false}
                variant="secondary"
              >
                {page > 1 ? "Về trang đầu" : "Xem sản phẩm"}
              </ButtonLink>
            }
          />
        )
      }
    </QueryState>
  );
}
