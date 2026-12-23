import Link from "next/link";
import { chipClasses } from "@/components/ui/chip";

// The open one may stand outside a narrow screen. "nearest" leaves the page itself where it is.
function showActive(element) {
  element?.scrollIntoView?.({ block: "nearest", inline: "center" });
}

// Views of one list, as links: [{ href, label, active }]. On phones the row scrolls to the side.
export default function ChipRow({ label, items }) {
  return (
    <nav aria-label={label} className="max-md:-mx-4">
      <ul className="flex gap-2 overflow-x-auto p-1 [scrollbar-width:none] max-md:px-4 md:-mx-1 md:flex-wrap">
        {items.map(({ href, label: text, active }) => (
          <li key={href} ref={active ? showActive : undefined} className="shrink-0">
            <Link
              href={href}
              prefetch={false}
              scroll={false}
              aria-current={active ? "page" : undefined}
              className={chipClasses(active)}
            >
              {text}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
