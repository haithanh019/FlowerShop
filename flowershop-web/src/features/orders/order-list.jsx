"use client";

import Link from "next/link";
import EmptyState from "@/components/common/empty-state";
import Pager from "@/components/common/pager";
import QueryState from "@/components/common/query-state";
import OrderCard from "@/features/orders/order-card";
import { useOrders } from "@/features/orders/use-orders";
import { buildListHref } from "@/utils/list-href";

const LINK_CLASSES =
  "inline-flex min-h-11 items-center rounded-control border border-primary bg-surface px-4 text-sm font-semibold text-primary hover:bg-background";

export default function OrderList({ accountId, page }) {
  const query = useOrders(accountId, page);

  return (
    <QueryState query={query} label="Đang tải đơn hàng...">
      {({ items, totalPages }) =>
        items.length ? (
          <>
            <ul className="grid gap-4">
              {items.map((order) => (
                <OrderCard key={order.id} order={order} href={`/orders/${order.id}`} />
              ))}
            </ul>
            <Pager
              label="Phân trang đơn hàng"
              page={page}
              totalPages={totalPages}
              hrefFor={(target) => buildListHref("/orders", { page: target })}
            />
          </>
        ) : (
          <EmptyState
            title={page > 1 ? "Trang này không có đơn hàng" : "Chưa có đơn hàng"}
            description={page > 1 ? undefined : "Các đơn bạn đặt sẽ hiển thị tại đây."}
            action={
              <Link
                href={page > 1 ? "/orders" : "/products"}
                prefetch={false}
                className={LINK_CLASSES}
              >
                {page > 1 ? "Về trang đầu" : "Xem sản phẩm"}
              </Link>
            }
          />
        )
      }
    </QueryState>
  );
}
