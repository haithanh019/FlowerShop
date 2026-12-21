import Image from "next/image";
import Icon from "@/components/ui/icon";
import PageTitle from "@/components/ui/page-title";
import { SITE } from "@/constants/site";
import SessionLink from "@/features/auth/session-link";

export default function AuthPanel({ title, description, children }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-2">
      <div className="relative hidden lg:block">
        <Image
          src="/images/auth.jpg"
          alt=""
          fill
          sizes="(min-width: 64rem) 50vw, 0px"
          className="object-cover"
        />
      </div>
      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto flex w-full max-w-lg flex-col justify-center px-2 py-6 sm:px-6"
      >
        <div className="flex flex-col rounded-control bg-surface p-5 shadow-panel sm:p-8">
          <p className="flex items-center gap-2 font-display text-2xl font-semibold text-primary">
            <Icon name="flower" />
            {SITE.name}
          </p>
          <PageTitle className="mt-6">{title}</PageTitle>
          <p className="mt-3 text-muted">{description}</p>
          {children}
          {/* Full navigation clears router state after a session change. */}
          <SessionLink
            href="/"
            className="mt-6 inline-flex min-h-11 items-center self-start text-sm font-medium text-primary underline"
          >
            Về trang chủ
          </SessionLink>
        </div>
      </main>
    </div>
  );
}
