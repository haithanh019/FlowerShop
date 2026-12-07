import Spinner from "@/components/ui/spinner";
import { cn } from "@/utils/cn";

export default function LoadingState({ label = "Đang tải dữ liệu...", className }) {
  return (
    <div
      role="status"
      className={cn(
        "flex items-center justify-center gap-3 rounded-panel p-6 text-primary",
        className,
      )}
    >
      <Spinner />
      <span className="text-sm font-medium break-words">{label}</span>
    </div>
  );
}
