import AuthPanel from "@/features/auth/auth-panel";
import LoginForm from "@/features/auth/login-form";
import { loginReturnTo } from "@/lib/auth/route-access";
import { SITE } from "@/constants/site";

export const metadata = { title: "Đăng nhập", robots: { index: false, follow: false } };

export default async function LoginPage({ searchParams }) {
  const returnTo = loginReturnTo((await searchParams)?.next);
  return (
    <AuthPanel title="Đăng nhập" description={`Chào mừng bạn trở lại ${SITE.name}.`}>
      <LoginForm returnTo={returnTo} />
    </AuthPanel>
  );
}
