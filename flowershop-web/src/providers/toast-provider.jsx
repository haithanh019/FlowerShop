"use client";

import { Toaster } from "sonner";

export default function ToastProvider() {
  return (
    <Toaster
      theme="light"
      position="bottom-right"
      closeButton
      duration={6000}
      visibleToasts={3}
      containerAriaLabel="Thông báo"
      toastOptions={{ closeButtonAriaLabel: "Đóng thông báo" }}
    />
  );
}
