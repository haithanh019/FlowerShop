"use client";

import { useEffect } from "react";
import Button from "@/components/ui/button";

// Shown when a page cannot render. The cause goes to the browser console, never to the customer.
export default function CrashPage({ error, retry }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="mx-auto max-w-3xl px-4 py-12 sm:px-6 sm:py-16">
      <title>Trang gặp sự cố | FlowerShop</title>
      <section
        role="alert"
        className="rounded-panel border border-border bg-surface p-6 shadow-panel sm:p-10"
      >
        <h1 className="font-display text-3xl font-semibold text-primary">Trang gặp sự cố</h1>
        <p className="mt-4">Vui lòng thử lại. Nếu vẫn chưa được, hãy quay lại sau ít phút.</p>
        <div className="mt-6 flex flex-wrap items-center gap-5">
          <Button onClick={() => retry()}>Thử lại</Button>
          {/* A full page load also clears the broken state. */}
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
          <a
            href="/"
            className="inline-flex min-h-11 items-center font-medium text-primary underline hover:text-primary-hover"
          >
            Về trang chủ
          </a>
        </div>
      </section>
    </main>
  );
}
