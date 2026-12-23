import { cn } from "@/utils/cn";

const PATHS = {
  bell: "M6 17v-7a6 6 0 0 1 12 0v7l1.5 1.5h-15L6 17ZM10 21h4",
  box: "m12 3 8 4.5v9L12 21l-8-4.5v-9L12 3ZM4 7.5l8 4.5 8-4.5M12 12v9",
  card: "M3 6h18v12H3zM3 10h18M7 15h3",
  cart: "M3 4h2l2.5 12h11l3-9H6M9 21a1 1 0 1 0 0-2 1 1 0 0 0 0 2ZM18 21a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z",
  chat: "M4 5h16v11H10l-5 4v-4H4V5ZM8 9h8M8 12h5",
  check: "m5 12.5 4.5 4.5L19 7.5",
  chevron: "m9 5 7 7-7 7",
  close: "M6 6l12 12M18 6 6 18",
  expand: "M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7",
  facebook: "M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3V2Z",
  filter:
    "M4 7h10M18 7h2M4 17h2M10 17h10M16 9a2 2 0 1 0 0-4 2 2 0 0 0 0 4ZM8 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z",
  flower:
    "M12 8C5 1 1 11 8 12c-7 5 2 11 4 4 2 7 11 1 4-4 7-1 3-11-4-4ZM12 14a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z",
  grid: "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z",
  home: "m3 11 9-8 9 8M5 10v11h14V10M9 21v-7h6v7",
  more: "M6 12a1 1 0 1 1-2 0 1 1 0 0 1 2 0ZM13 12a1 1 0 1 1-2 0 1 1 0 0 1 2 0ZM20 12a1 1 0 1 1-2 0 1 1 0 0 1 2 0Z",
  pause: "M8 5v14M16 5v14",
  play: "m8 5 11 7-11 7V5Z",
  help: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .8-1 1.7M12 17h.01",
  search: "M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13ZM16 16l5 5",
  star: "m12 4 2.4 5 5.6.8-4 3.9.9 5.5-4.9-2.6-4.9 2.6.9-5.5-4-3.9 5.6-.8Z",
  tag: "M3 12V4h8l10 10-8 7L3 12ZM8 9.5a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z",
  trash: "M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5",
  truck:
    "M3 6h11v10H3zM14 9h4l3 4v3h-7M7 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4ZM17 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z",
  user: "M12 11.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM4 21v-2a8 8 0 0 1 16 0v2",
  warning: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM12 7v6M12 17h.01",
};

// Decorative only: the control or the text next to it carries the meaning.
export default function Icon({ name, className = "size-5" }) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cn("shrink-0", className)}
    >
      <path d={PATHS[name]} />
    </svg>
  );
}
