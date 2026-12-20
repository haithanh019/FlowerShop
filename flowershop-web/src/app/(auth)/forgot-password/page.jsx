import AuthPanel from "@/features/auth/auth-panel";
import ForgotPasswordForm from "@/features/auth/forgot-password-form";

export const metadata = { title: "Quên mật khẩu", robots: { index: false, follow: false } };

export default function ForgotPasswordPage() {
  return (
    <AuthPanel
      title="Quên mật khẩu"
      description="Nhập email của tài khoản để nhận liên kết đặt lại mật khẩu."
    >
      <ForgotPasswordForm />
    </AuthPanel>
  );
}
