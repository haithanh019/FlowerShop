import { cn } from "@/utils/cn";
import { CONTROL_CLASSES } from "./control-styles";

export default function Select({ children, className, ...props }) {
  return (
    <select {...props} className={cn(CONTROL_CLASSES, "select-arrow min-h-11", className)}>
      {children}
    </select>
  );
}
