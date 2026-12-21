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
      offset={{
        right: "calc(24px + var(--corner-clearance, 0px))",
        bottom: "calc(32px + var(--storefront-nav-clearance, 0px) + var(--notice-lift, 0px))",
      }}
      mobileOffset={{
        bottom: "calc(16px + var(--storefront-nav-clearance, 0px) + var(--notice-lift, 0px))",
      }}
      toastOptions={{
        closeButtonAriaLabel: "Đóng thông báo",
        actionButtonStyle: { background: "var(--color-primary)" },
      }}
    />
  );
}
