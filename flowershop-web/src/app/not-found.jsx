import Link from "next/link";

export const metadata = { title: "Không tìm thấy trang" };

export default function NotFound() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-12 sm:px-6 sm:py-16">
      <section className="rounded-panel border border-border bg-surface p-6 shadow-panel sm:p-10">
        <h1 className="font-display text-3xl font-semibold text-primary">Không tìm thấy trang</h1>
        <p className="mt-4">Trang bạn yêu cầu không tồn tại.</p>
        <Link
          className="mt-6 inline-flex min-h-11 items-center font-medium text-primary underline hover:text-primary-hover"
          href="/"
        >
          Về trang chủ
        </Link>
      </section>
    </main>
  );
}
