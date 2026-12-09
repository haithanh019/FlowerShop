import { cn } from "@/utils/cn";

export default function EmptyState({
  title = "Chưa có dữ liệu",
  description = "Không có nội dung để hiển thị.",
  action,
  className,
}) {
  return (
    <div
      className={cn(
        "grid min-w-0 justify-items-center gap-3 rounded-panel border border-border bg-surface p-6 text-center",
        className,
      )}
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="size-10 text-muted"
      >
        <path d="M4 7h16l2 10H2L4 7Z" />
        <path d="M2 17h6l2 2h4l2-2h6M8 4h8" />
      </svg>
      <p className="font-semibold text-foreground wrap-break-word">{title}</p>
      {description && <p className="max-w-sm text-sm text-muted wrap-break-word">{description}</p>}
      {action}
    </div>
  );
}
