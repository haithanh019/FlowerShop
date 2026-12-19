import Link from "next/link";
import RegisterForm from "@/features/auth/register-form";
import { SITE } from "@/constants/site";

export const metadata = { title: "Đăng ký", robots: { index: false, follow: false } };

export default function RegisterPage() {
  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="mx-auto w-full max-w-lg px-4 py-8 sm:px-6 sm:py-12"
    >
      <div className="rounded-panel border border-border bg-surface p-5 shadow-panel sm:p-8">
        <p className="font-display text-lg font-semibold text-primary">{SITE.name}</p>
        <h1 className="mt-3 font-display text-3xl font-semibold text-primary">Đăng ký</h1>
        <p className="mt-2 text-sm text-muted">Tạo tài khoản để mua sắm tại FlowerShop.</p>
        <RegisterForm />
        <Link
          href="/"
          className="mt-5 inline-flex min-h-11 items-center text-sm font-medium text-primary underline"
        >
          Về trang chủ
        </Link>
      </div>
    </main>
  );
}
