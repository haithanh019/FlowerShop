"use client";

import { useState } from "react";
import LoadingState from "@/components/common/loading-state";
import Button from "@/components/ui/button";
import { getSafeErrorMessage } from "@/lib/ui/form-errors";
import { requestAccountAction } from "./account-client";
import AuthMessage from "./auth-message";
import { verifyEmailSchema } from "./auth.schema";
import { useLinkCode } from "./use-link-code";

// Mail programs open links to scan them, so only a press of the button uses the code.
function VerifyButton({ code }) {
  const [state, setState] = useState({ status: "idle" });

  async function verify() {
    setState({ status: "busy" });
    try {
      await requestAccountAction("verify-email", { code });
      setState({ status: "done" });
    } catch (error) {
      setState({ status: "idle", error: getSafeErrorMessage(error) });
    }
  }

  if (state.status === "done") {
    return (
      <AuthMessage success href="/products" linkText="Xem sản phẩm">
        Email đã được xác minh.
      </AuthMessage>
    );
  }
  return (
    <>
      {state.error && (
        <AuthMessage href="/account" linkText="Gửi lại mail trong trang tài khoản">
          {state.error}
        </AuthMessage>
      )}
      <Button loading={state.status === "busy"} onClick={verify} className="mt-6 w-full">
        Xác minh email
      </Button>
    </>
  );
}

export default function VerifyEmail() {
  const code = useLinkCode();
  if (code === null) return <LoadingState label="Đang mở liên kết..." />;
  if (!verifyEmailSchema.safeParse({ code }).success) {
    return (
      <AuthMessage href="/account" linkText="Gửi lại mail trong trang tài khoản">
        Liên kết không đầy đủ. Hãy mở lại từ mail.
      </AuthMessage>
    );
  }
  return <VerifyButton key={code} code={code} />;
}
