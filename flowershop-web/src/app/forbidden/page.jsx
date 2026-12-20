import MessagePage from "@/components/layouts/message-page";
import ButtonLink from "@/components/ui/button-link";

export const metadata = {
  title: "Không có quyền truy cập",
  robots: { index: false, follow: false },
};

export default function ForbiddenPage() {
  return (
    <MessagePage
      icon="warning"
      title="Không có quyền truy cập"
      text="Tài khoản hiện tại không có quyền truy cập trang này."
    >
      <ButtonLink href="/">Về trang chủ</ButtonLink>
    </MessagePage>
  );
}
