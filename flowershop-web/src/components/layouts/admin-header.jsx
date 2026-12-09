import Link from "next/link";
import LogoutButton from "@/features/auth/logout-button";
import { SITE } from "@/constants/site";

export default function AdminHeader() {
  return (
    <header className="border-b border-border bg-surface">
      <a
        href="#admin-main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-30 focus:rounded-control focus:bg-surface focus:p-3 focus:text-primary"
      >
        Đến nội dung quản trị
      </a>
      <div className="mx-auto flex max-w-content flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6">
        <Link
          href="/admin"
          prefetch={false}
          className="inline-flex min-h-11 items-center gap-2 font-display text-xl font-semibold text-primary"
        >
          {SITE.name} <span className="font-sans text-xs font-medium text-muted">Admin</span>
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/"
            className="inline-flex min-h-11 items-center rounded-control px-3 text-sm font-medium text-primary hover:bg-background"
          >
            Về cửa hàng
          </Link>
          <LogoutButton />
        </div>
      </div>
    </header>
  );
}
