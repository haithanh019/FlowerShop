import Icon from "@/components/ui/icon";

// Decorative fallback while a photo loads, and for a product without a usable image.
export default function ProductArtwork() {
  return (
    <div
      aria-hidden="true"
      className="grid aspect-4/5 w-full place-items-center rounded-control bg-blush text-accent"
    >
      <Icon name="flower" className="size-1/3" />
    </div>
  );
}
