import { cn } from "@/utils/cn";

// The title of a part of a page, everywhere in the same style. Like PageTitle, a caller with a ref
// moves the focus here.
export default function SectionTitle({ className, children, ...props }) {
  return (
    <h2
      {...props}
      tabIndex={props.ref ? -1 : undefined}
      className={cn(
        "font-display text-xl leading-snug font-semibold wrap-break-word text-foreground sm:text-2xl",
        className,
      )}
    >
      {children}
    </h2>
  );
}
