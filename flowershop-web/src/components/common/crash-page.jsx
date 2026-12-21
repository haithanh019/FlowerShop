"use client";

import { useEffect } from "react";
import MessagePage from "@/components/layouts/message-page";
import Button from "@/components/ui/button";
import { getButtonClasses } from "@/components/ui/button-styles";
import { SITE } from "@/constants/site";

// Shown when a page cannot render. The cause goes to the browser console, never to the customer.
export default function CrashPage({ error, retry }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <>
      <title>{`Trang gặp sự cố | ${SITE.name}`}</title>
      <MessagePage
        role="alert"
        icon="warning"
        title="Trang gặp sự cố"
        text="Vui lòng thử lại. Nếu vẫn chưa được, hãy quay lại sau ít phút."
      >
        <Button onClick={() => retry()}>Thử lại</Button>
        {/* A full page load also clears the broken state. */}
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a href="/" className={getButtonClasses({ variant: "secondary" })}>
          Về trang chủ
        </a>
      </MessagePage>
    </>
  );
}
