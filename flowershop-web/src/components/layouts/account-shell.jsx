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

// The frame of the customer's own pages: tabs above on small screens, a list beside on wide ones.
// current is the address of the open one.
export default function AccountShell({ current, children }) {
  return (
    <div className="mx-auto grid w-full max-w-content items-start gap-5 px-4 pb-10 sm:px-6 lg:grid-cols-[14rem_minmax(0,1fr)] lg:gap-12 lg:pt-6">
      <nav
        aria-label="Trang của tôi"
        className="min-w-0 max-lg:-mx-4 max-lg:border-b max-lg:border-border max-lg:px-2 sm:max-lg:-mx-6 lg:sticky lg:top-24"
      >
        <ul className="grid grid-cols-4 lg:grid-cols-1 lg:gap-1">
          {CUSTOMER_LINKS.map(({ href, label }) => (
            <li key={href} className="min-w-0">
              <Link
                href={href}
                prefetch={false}
                aria-current={href === current ? "page" : undefined}
                className={cn(
                  "flex h-full min-h-12 items-center text-sm -outline-offset-2 max-lg:justify-center max-lg:border-b-2 max-lg:text-center lg:gap-3 lg:rounded-control lg:px-4",
                  href === current
                    ? "border-primary font-semibold text-primary lg:bg-blush"
                    : "border-transparent font-medium text-muted hover:text-primary lg:hover:bg-subtle",
                )}
              >
                <Icon name={ICONS[href]} className="size-5 max-lg:hidden" />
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
