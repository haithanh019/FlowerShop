import Link from "next/link";
import Icon from "@/components/ui/icon";
import { CUSTOMER_LINKS } from "@/constants/navigation";
import { cn } from "@/utils/cn";

const ICONS = {
  "/account": "user",
  "/orders": "box",
  "/reviews": "star",
  "/notifications": "bell",
  "/messages": "chat",
};

// The frame of the customer's own pages. current is the address of the open one.
export default function AccountShell({ current, children }) {
  return (
    <div className="mx-auto grid w-full max-w-content items-start gap-3 px-2 py-4 sm:gap-4 sm:px-6 sm:py-6 lg:grid-cols-[15rem_minmax(0,1fr)]">
      <nav
        aria-label="Trang của tôi"
        className="min-w-0 rounded-control bg-surface p-2 lg:sticky lg:top-24"
      >
        <ul className="grid grid-cols-5 gap-1 lg:grid-cols-1">
          {CUSTOMER_LINKS.map(({ href, label }) => (
            <li key={href} className="min-w-0">
              <Link
                href={href}
                prefetch={false}
                aria-current={href === current ? "page" : undefined}
                className={cn(
                  "flex h-full min-h-11 items-center gap-1 rounded-control px-1 py-2 text-xs font-medium max-lg:flex-col max-lg:text-center sm:text-sm lg:gap-3 lg:px-4",
                  href === current
                    ? "bg-blush font-semibold text-primary"
                    : "text-muted hover:bg-blush/60 hover:text-primary",
                )}
              >
                <Icon name={ICONS[href]} />
                {label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <main id="main-content" tabIndex={-1} className="min-w-0">
        {children}
      </main>
    </div>
  );
}
