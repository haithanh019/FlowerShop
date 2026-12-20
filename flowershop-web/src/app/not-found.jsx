import MessagePage from "@/components/layouts/message-page";
import ButtonLink from "@/components/ui/button-link";

export const metadata = { title: "Không tìm thấy trang" };

export default function NotFound() {
  return (
    <MessagePage title="Không tìm thấy trang" text="Trang bạn yêu cầu không tồn tại.">
      <ButtonLink href="/">Về trang chủ</ButtonLink>
    </MessagePage>
  );
}
