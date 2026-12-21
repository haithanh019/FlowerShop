import Icon from "@/components/ui/icon";
import { cn } from "@/utils/cn";

export default function EmptyState({
  title = "Chưa có dữ liệu",
  description = "Không có nội dung để hiển thị.",
  icon = "flower",
  action,
  className,
}) {
  return (
    <div
      className={cn(
        "grid min-w-0 justify-items-center gap-3 rounded-control bg-surface px-4 py-10 text-center",
        className,
      )}
    >
      <span className="mb-2 grid size-20 place-items-center rounded-full bg-blush text-primary">
        <Icon name={icon} className="size-9" />
      </span>
      <p className="font-display text-2xl font-semibold text-foreground wrap-break-word">{title}</p>
      {description && <p className="max-w-sm text-sm text-muted wrap-break-word">{description}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}
