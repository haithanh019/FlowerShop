"use client";

import { Toaster } from "sonner";

export default function ToastProvider() {
  return (
    <Toaster
      theme="light"
      position="top-right"
      closeButton
      duration={6000}
      visibleToasts={3}
      containerAriaLabel="Thông báo"
      offset={{ top: "var(--notice-top)", right: "1rem" }}
      mobileOffset={{ top: "var(--notice-top)", left: "0.75rem", right: "0.75rem" }}
      toastOptions={{ closeButtonAriaLabel: "Đóng thông báo" }}
    />
  );
}
