"use client";

import { Suspense, useEffect, useRef } from "react";
import { useSearchParams } from "next/navigation";
import Input from "@/components/ui/input";

// Writes the keyword of the URL into the field, but only when the keyword changes.
function KeywordSync({ inputRef }) {
  const keyword = useSearchParams().get("q") ?? "";
  const shown = useRef("");

  useEffect(() => {
    if (keyword === shown.current) return;
    shown.current = keyword;
    inputRef.current.value = keyword;
  }, [keyword, inputRef]);

  return null;
}

// The URL is unknown while a static page is built. Only the sync waits for it: replacing the field
// itself would lose text typed while the page was still loading.
export default function HeaderSearchInput() {
  const inputRef = useRef(null);
  return (
    <>
      <Input
        ref={inputRef}
        type="search"
        name="q"
        aria-label="Từ khóa sản phẩm"
        placeholder="Tìm kiếm hoa..."
        maxLength={250}
        className="rounded-full! border-border! bg-background! pr-12! pl-5!"
      />
      <Suspense>
        <KeywordSync inputRef={inputRef} />
      </Suspense>
    </>
  );
}
