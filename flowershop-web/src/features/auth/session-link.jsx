"use client";

import Link from "next/link";

// A full document navigation discards the old account's client/router state.
export default function SessionLink({ href, children, className }) {
  return (
    <Link
      href={href}
      prefetch={false}
      className={className}
      onNavigate={(event) => {
        event.preventDefault();
        window.location.assign(href);
      }}
    >
      {children}
    </Link>
  );
}
