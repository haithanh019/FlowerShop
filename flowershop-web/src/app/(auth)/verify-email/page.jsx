import AuthPanel from "@/features/auth/auth-panel";
import VerifyEmail from "@/features/auth/verify-email";

export const metadata = { title: "Xác minh email", robots: { index: false, follow: false } };

export default function VerifyEmailPage() {
  return (
    <AuthPanel title="Xác minh email" description="Xác nhận đây là địa chỉ email của bạn.">
      <VerifyEmail />
    </AuthPanel>
  );
}
