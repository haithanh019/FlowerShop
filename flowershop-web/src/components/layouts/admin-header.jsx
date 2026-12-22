import Link from "next/link";
import Brand from "@/components/common/brand";
import ButtonLink from "@/components/ui/button-link";
import ChatButton from "@/features/chat/chat-button";
import LogoutButton from "@/features/auth/logout-button";

export default function AdminHeader() {
  return (
    <header className="z-20 border-b border-border bg-surface/95 backdrop-blur lg:sticky lg:top-0">
      <a
        href="#admin-main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-30 focus:rounded-control focus:bg-surface focus:p-3 focus:text-primary"
      >
        Đến nội dung quản trị
      </a>
      <div className="mx-auto flex max-w-content flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <Link
          href="/admin"
          prefetch={false}
          className="inline-flex min-h-11 items-center gap-2 font-display text-xl sm:text-2xl font-semibold text-primary"
        >
          <Brand />
          <span className="rounded-full bg-blush px-3 py-1 max-sm:hidden font-sans text-xs font-semibold">
            Admin
          </span>
        </Link>
        <div className="flex flex-wrap items-center sm:gap-2">
          <ChatButton
            className="relative inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-full px-2 text-sm font-semibold text-primary hover:bg-blush sm:px-4 sm:[--icon-center:1.625rem]"
            labelClassName="max-sm:sr-only"
          />
          <ButtonLink href="/" variant="ghost" className="max-sm:px-2!">
            Về cửa hàng
          </ButtonLink>
          <LogoutButton className="max-sm:px-2!" />
        </div>
      </div>
    </header>
  );
}
