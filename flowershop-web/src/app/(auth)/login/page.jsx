import { loginReturnTo } from "@/lib/auth/route-access";
import SessionLink from "@/features/auth/session-link";
import LoginForm from "@/features/auth/login-form";
import { SITE } from "@/constants/site";

export const metadata = { title: "Đăng nhập", robots: { index: false, follow: false } };

export default async function LoginPage({ searchParams }) {
  const returnTo = loginReturnTo((await searchParams)?.next);
  return (
    <main id="main-content" tabIndex={-1} className="mx-auto w-full max-w-lg px-4 py-12 sm:px-6">
      <div className="rounded-panel border border-border bg-surface p-6 shadow-panel sm:p-10">
        <p className="font-display text-lg font-semibold text-primary">{SITE.name}</p>
        <h1 className="mt-3 font-display text-3xl font-semibold text-primary">Đăng nhập</h1>
        <p className="mt-2 text-sm text-muted">Chào mừng bạn trở lại FlowerShop.</p>
        <LoginForm returnTo={returnTo} />
        {/* Full navigation clears router state after a session change. */}
        <SessionLink
          href="/"
          className="mt-6 inline-flex min-h-11 items-center text-primary underline"
        >
          Về trang chủ
        </SessionLink>
      </div>
    </main>
  );
}
