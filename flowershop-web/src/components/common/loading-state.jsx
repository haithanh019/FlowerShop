import Spinner from "@/components/ui/spinner";
import { cn } from "@/utils/cn";

// With children, their shape stands for the content and only the label is announced.
export default function LoadingState({ label = "Đang tải dữ liệu...", className, children }) {
  if (children) {
    return (
      <div role="status" className={className}>
        <span className="sr-only">{label}</span>
        {children}
      </div>
    );
  }
  return (
    <div
      role="status"
      className={cn(
        "flex items-center justify-center gap-3 rounded-panel p-6 text-primary",
        className,
      )}
    >
      <Spinner />
      <span className="text-sm font-medium wrap-break-word">{label}</span>
    </div>
  );
}
