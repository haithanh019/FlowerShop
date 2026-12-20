import Link from "next/link";

export function AdminLinkButton({ href, children }) {
  return (
    <Link
      href={href}
      prefetch={false}
      className="inline-flex min-h-11 items-center rounded-control bg-primary px-4 text-sm font-semibold text-on-primary hover:bg-primary-hover"
    >
      {children}
    </Link>
  );
}

export default function AdminPage({ title, action, children }) {
  return (
    <>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-3xl font-semibold wrap-break-word text-primary">
          {title}
        </h1>
        {action}
      </div>
      {children}
    </>
  );
}
