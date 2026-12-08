import Link from "next/link";

// Temporary route foundation; replaced by the corresponding business feature.
export default function RoutePlaceholder({ title, children }) {
  return (
    <main id="main-content" tabIndex={-1} className="mx-auto max-w-content px-4 py-12 sm:px-6">
      <div className="rounded-panel border border-border bg-surface p-6 shadow-panel sm:p-10">
        <h1 className="font-display text-3xl font-semibold text-primary wrap-break-word">
          {title}
        </h1>
        <p className="mt-4 text-muted">Chức năng đang được phát triển.</p>
        {children}
        <Link href="/" className="mt-6 inline-flex min-h-11 items-center text-primary underline">
          Về trang chủ
        </Link>
      </div>
    </main>
  );
}
