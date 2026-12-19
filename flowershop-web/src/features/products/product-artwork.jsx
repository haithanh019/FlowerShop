// Decorative fallback: list DTOs have no image field, and a product may have no usable image.
export default function ProductArtwork() {
  return (
    <div
      aria-hidden="true"
      className="grid aspect-square w-full place-items-center rounded-control bg-background text-accent"
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="size-1/3"
      >
        <path d="M12 8C5 1 1 11 8 12c-7 5 2 11 4 4 2 7 11 1 4-4 7-1 3-11-4-4Z" />
        <circle cx="12" cy="12" r="2" />
      </svg>
    </div>
  );
}
