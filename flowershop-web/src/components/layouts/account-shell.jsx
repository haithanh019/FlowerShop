import Link from "next/link";
import Icon from "@/components/ui/icon";
import { CUSTOMER_LINKS } from "@/constants/navigation";
import { cn } from "@/utils/cn";

const ICONS = {
  "/account": "user",
  "/orders": "box",
  "/reviews": "star",
  "/notifications": "bell",
};

// The frame of the customer's own pages. current is the address of the open one.
export default function AccountShell({ current, children }) {
  return (
    <div className="mx-auto grid w-full max-w-content gap-6 px-4 py-6 sm:px-6 sm:py-12 lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-16">
      <nav aria-label="Trang của tôi" className="min-w-0">
        <ul className="grid grid-cols-2 gap-1 lg:sticky lg:top-24 lg:grid-cols-1 lg:gap-2">
          {CUSTOMER_LINKS.map(({ href, label }) => (
            <li key={href} className="min-w-0">
              <Link
                href={href}
                prefetch={false}
                aria-current={href === current ? "page" : undefined}
                className={cn(
                  "flex min-h-11 items-center gap-2 rounded-full px-3 text-sm font-medium lg:gap-3 lg:px-4",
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
      <main id="main-content" tabIndex={-1} className="min-w-0 max-w-3xl">
        {children}
      </main>
    </div>
  );
}
