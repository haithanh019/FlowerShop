import AuthPanel from "@/features/auth/auth-panel";
import RegisterForm from "@/features/auth/register-form";
import { SITE } from "@/constants/site";

export const metadata = { title: "Đăng ký", robots: { index: false, follow: false } };

export default function RegisterPage() {
  return (
    <AuthPanel title="Đăng ký" description={`Tạo tài khoản để mua sắm tại ${SITE.name}.`}>
      <RegisterForm />
    </AuthPanel>
  );
}
