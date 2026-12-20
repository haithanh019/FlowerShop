"use client";

import CrashPage from "@/components/common/crash-page";
import { SITE } from "@/constants/site";
import "./globals.css";

// Replaces the root layout, so it needs its own document.
export default function GlobalError(props) {
  return (
    <html lang={SITE.locale}>
      <body>
        <CrashPage {...props} />
      </body>
    </html>
  );
}
