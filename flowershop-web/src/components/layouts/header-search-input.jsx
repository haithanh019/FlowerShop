"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Input from "@/components/ui/input";

function SearchInput({ value }) {
  return (
    <Input
      type="search"
      name="q"
      aria-label="Từ khóa sản phẩm"
      placeholder="Tìm kiếm hoa..."
      maxLength={250}
      className="min-w-0"
      defaultValue={value}
    />
  );
}

function CurrentSearchInput() {
  const value = useSearchParams().get("q") ?? "";
  // The key follows back and forward navigation.
  return <SearchInput key={value} value={value} />;
}

// The URL is unknown while a static page is built, so the empty field is the fallback.
export default function HeaderSearchInput() {
  return (
    <Suspense fallback={<SearchInput />}>
      <CurrentSearchInput />
    </Suspense>
  );
}
