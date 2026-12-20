import { cn } from "@/utils/cn";

const PROMISES = [
  {
    title: "Trả tiền theo cách bạn muốn",
    text: "Tiền mặt khi nhận hoa hoặc chuyển khoản.",
    icon: <path d="M3 6h18v12H3zM3 10h18M7 15h3" />,
  },
  {
    title: "Theo dõi từng bước",
    text: "Đơn hàng được cập nhật trên web và qua email.",
    icon: (
      <path d="M3 6h11v10H3zM14 9h4l3 4v3h-7M7 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4ZM17 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z" />
    ),
  },
  {
    title: "Đánh giá thật",
    text: "Chỉ khách đã mua hoa mới có thể đánh giá.",
    icon: <path d="m12 4 2.4 5 5.6.8-4 3.9.9 5.5-4.9-2.6-4.9 2.6.9-5.5-4-3.9 5.6-.8Z" />,
  },
];

export default function ShopPromises({ className }) {
  return (
    <ul className={cn("grid", className)}>
      {PROMISES.map(({ title, text, icon }) => (
        <li key={title} className="flex min-w-0 items-start gap-3">
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="size-6 shrink-0 text-leaf"
          >
            {icon}
          </svg>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-foreground">{title}</p>
            <p className="mt-0.5 text-sm text-muted">{text}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}
