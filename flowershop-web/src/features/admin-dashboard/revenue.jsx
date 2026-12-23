"use client";

import { useState } from "react";
import QueryState from "@/components/common/query-state";
import SectionTitle from "@/components/ui/section-title";
import { useRevenue } from "@/features/admin-orders/use-admin-orders";
import { cn } from "@/utils/cn";
import { formatCurrency } from "@/utils/currency";

const TOTALS = [
  ["today", "Hôm nay"],
  ["last7Days", "7 ngày qua"],
  ["thisMonth", "Tháng này"],
];

// Pointing at a day reads it out above the columns; the table below has every number as text.
function RevenueChart({ days }) {
  const [pointed, setPointed] = useState(null);
  const best = days.reduce((top, day) => (day.amount > top.amount ? day : top));
  if (!best.amount) {
    return <p className="text-sm text-muted">Chưa thu tiền đơn nào trong 30 ngày qua.</p>;
  }
  const shown = pointed ?? best;

  return (
    <div className="min-w-0">
      <p className="text-sm text-muted">
        {pointed ? "Ngày" : "Cao nhất 30 ngày qua:"} {shown.date}
        {" · "}
        <span className="font-semibold text-foreground">{formatCurrency(shown.amount)}</span>
        {" · "}
        {shown.orderCount} đơn
      </p>
      <div aria-hidden="true" onPointerLeave={() => setPointed(null)}>
        <div className="mt-3 flex h-32 border-b border-border">
          {days.map((day) => (
            <div
              key={day.date}
              onPointerEnter={() => setPointed(day)}
              className="flex flex-1 items-end justify-center px-px"
            >
              {day.amount > 0 && (
                <div
                  className={cn(
                    "min-h-1 w-full max-w-6 rounded-t-sm",
                    day === pointed ? "bg-deep" : "bg-primary",
                  )}
                  style={{ height: `${(day.amount / best.amount) * 100}%` }}
                />
              )}
            </div>
          ))}
        </div>
        <p className="mt-1 flex justify-between text-xs text-muted">
          <span>{days[0].date.slice(0, 5)}</span>
          <span>{days[Math.floor(days.length / 2)].date.slice(0, 5)}</span>
          <span>{days.at(-1).date.slice(0, 5)}</span>
        </p>
      </div>
      <details className="mt-2 text-sm">
        <summary className="w-fit cursor-pointer py-1 text-primary">Xem từng ngày</summary>
        <table className="mt-1 w-full max-w-md">
          <caption className="sr-only">Doanh thu 30 ngày qua, chỉ những ngày có tiền</caption>
          <thead>
            <tr className="border-b border-border text-left text-muted">
              <th className="py-2 font-medium">Ngày</th>
              <th className="py-2 text-right font-medium">Số đơn</th>
              <th className="py-2 text-right font-medium">Doanh thu</th>
            </tr>
          </thead>
          <tbody>
            {days
              .filter(({ amount }) => amount > 0)
              .reverse()
              .map(({ date, amount, orderCount }) => (
                <tr key={date} className="border-b border-border tabular-nums">
                  <td className="py-2">{date}</td>
                  <td className="py-2 text-right">{orderCount}</td>
                  <td className="py-2 text-right font-medium">{formatCurrency(amount)}</td>
                </tr>
              ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}

export default function Revenue({ accountId }) {
  const query = useRevenue(accountId);
  return (
    <section aria-labelledby="revenue-title">
      <SectionTitle id="revenue-title" className="mb-3">
        Doanh thu
      </SectionTitle>
      <div className="rounded-panel border border-border bg-surface p-4 sm:p-5">
        <QueryState query={query} label="Đang tải doanh thu...">
          {(revenue) => (
            <div className="grid gap-6 lg:grid-cols-[14rem_minmax(0,1fr)]">
              <dl className="grid content-start gap-4 sm:grid-cols-3 lg:grid-cols-1">
                {TOTALS.map(([key, label]) => (
                  <div
                    key={key}
                    className="max-sm:grid max-sm:grid-cols-[1fr_auto] max-sm:items-center"
                  >
                    <dt className="text-sm text-muted">{label}</dt>
                    <dd className="text-2xl font-semibold text-foreground max-sm:row-span-2">
                      {formatCurrency(revenue[key].amount)}
                    </dd>
                    <dd className="text-sm text-muted">
                      {revenue[key].orderCount} đơn đã thu tiền
                    </dd>
                  </div>
                ))}
              </dl>
              <RevenueChart days={revenue.days} />
            </div>
          )}
        </QueryState>
      </div>
    </section>
  );
}
