import { cn } from "@/utils/cn";

// A caller with a ref moves the focus here after an action removed its own control.
export default function PageTitle({ className, children, ...props }) {
  return (
    <h1
      {...props}
      tabIndex={props.ref ? -1 : undefined}
      className={cn(
        "font-display text-3xl leading-tight font-semibold text-balance wrap-break-word text-foreground sm:text-5xl",
        className,
      )}
    >
      {children}
    </h1>
  );
}
