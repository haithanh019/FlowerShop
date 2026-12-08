import Link from "next/link";

export const metadata = {
  title: "Không thể xác minh phiên",
  robots: { index: false, follow: false },
};

export default function SessionUnavailablePage() {
  return (
    <main className="mx-auto max-w-lg px-4 py-12 sm:px-6">
      <div className="rounded-panel border border-border bg-surface p-6 shadow-panel sm:p-10">
        <h1 className="font-display text-3xl font-semibold text-primary">
          Không thể xác minh phiên
        </h1>
        <p className="mt-4 text-muted">
          Không thể xác minh phiên đăng nhập lúc này. Vui lòng thử lại sau.
        </p>
        <Link href="/" className="mt-6 inline-flex min-h-11 items-center text-primary underline">
          Về trang chủ
        </Link>
      </div>
    </main>
  );
}
