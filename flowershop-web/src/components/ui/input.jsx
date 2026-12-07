import { cn } from "@/utils/cn";
import { CONTROL_CLASSES } from "./control-styles";

export default function Input({ className, type = "text", ...props }) {
  return <input {...props} type={type} className={cn(CONTROL_CLASSES, "min-h-11", className)} />;
}
