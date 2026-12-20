import AuthPanel from "@/features/auth/auth-panel";
import ResetPasswordForm from "@/features/auth/reset-password-form";

export const metadata = { title: "Đặt lại mật khẩu", robots: { index: false, follow: false } };

export default function ResetPasswordPage() {
  return (
    <AuthPanel
      title="Đặt lại mật khẩu"
      description="Sau khi đổi, bạn cần đăng nhập lại trên mọi thiết bị."
    >
      <ResetPasswordForm />
    </AuthPanel>
  );
}
