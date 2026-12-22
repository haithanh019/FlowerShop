import Icon from "@/components/ui/icon";
import { cn } from "@/utils/cn";

// Decorative fallback while a photo loads, and for a product without a usable image.
export default function ProductArtwork({ className = "aspect-4/5 w-full rounded-control" }) {
  return (
    <div
      aria-hidden="true"
      className={cn("grid place-items-center bg-blush text-accent", className)}
    >
      <Icon name="flower" className="size-1/3" />
    </div>
  );
}
