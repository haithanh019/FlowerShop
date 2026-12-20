import MessagePage from "@/components/layouts/message-page";
import ButtonLink from "@/components/ui/button-link";
import LogoutButton from "@/features/auth/logout-button";

export const metadata = {
  title: "Không thể xác minh phiên",
  robots: { index: false, follow: false },
};

export default function SessionUnavailablePage() {
  return (
    <MessagePage
      icon="warning"
      title="Không thể xác minh phiên"
      text="Không thể xác minh phiên đăng nhập lúc này. Vui lòng thử lại sau."
    >
      <ButtonLink href="/">Về trang chủ</ButtonLink>
      <LogoutButton />
    </MessagePage>
  );
}
