import Icon from "@/components/ui/icon";
import { cn } from "@/utils/cn";

const PROMISES = [
  {
    title: "Trả tiền theo cách bạn muốn",
    text: "Tiền mặt khi nhận hàng hoặc chuyển khoản.",
    icon: "card",
  },
  {
    title: "Theo dõi từng bước",
    text: "Đơn hàng được cập nhật trên web và qua email.",
    icon: "truck",
  },
  {
    title: "Đánh giá thật",
    text: "Chỉ khách đã mua hàng mới có thể đánh giá.",
    icon: "star",
  },
];

export default function ShopPromises({ className }) {
  return (
    <ul className={cn("grid", className)}>
      {PROMISES.map(({ title, text, icon }) => (
        <li key={title} className="flex min-w-0 items-start gap-3">
          <Icon name={icon} className="size-6 text-leaf" />
          <div className="min-w-0">
            <p className="text-sm font-semibold text-foreground">{title}</p>
            <p className="mt-0.5 text-sm text-muted">{text}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}
