import { cn } from "@/utils/cn";
import { CONTROL_CLASSES } from "./control-styles";

export default function Textarea({ className, rows = 4, ...props }) {
  return <textarea {...props} rows={rows} className={cn(CONTROL_CLASSES, "resize-y", className)} />;
}
