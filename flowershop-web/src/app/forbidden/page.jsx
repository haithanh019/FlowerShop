import Link from "next/link";

export const metadata = {
  title: "Không có quyền truy cập",
  robots: { index: false, follow: false },
};

export default function ForbiddenPage() {
  return (
    <main className="mx-auto max-w-lg px-4 py-12 sm:px-6">
      <div className="rounded-panel border border-border bg-surface p-6 shadow-panel sm:p-10">
        <h1 className="font-display text-3xl font-semibold text-primary">
          Không có quyền truy cập
        </h1>
        <p className="mt-4 text-muted">Tài khoản hiện tại không có quyền truy cập trang này.</p>
        <Link href="/" className="mt-6 inline-flex min-h-11 items-center text-primary underline">
          Về trang chủ
        </Link>
      </div>
    </main>
  );
}
