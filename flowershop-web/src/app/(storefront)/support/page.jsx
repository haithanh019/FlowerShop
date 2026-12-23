import Link from "next/link";
import OpenChatButton from "@/features/chat/open-chat-button";
import InfoPage from "@/components/layouts/info-page";
import { canonicalUrl } from "@/lib/seo/site-url";
import { SITE } from "@/constants/site";

export const metadata = {
  title: "Hỗ trợ khách hàng",
  description: `Hướng dẫn tìm sản phẩm, xem đánh giá và sử dụng tài khoản tại ${SITE.name}.`,
  alternates: canonicalUrl("/support"),
};

const LINK_CLASSES = "font-semibold text-primary underline underline-offset-4";

// Describe only what the storefront does today.
const SECTIONS = [
  {
    title: "Tìm sản phẩm phù hợp",
    content: (
      <>
        Nhập tên hoa hoặc bánh vào ô tìm kiếm ở đầu trang, hoặc mở{" "}
        <Link href="/products" className={LINK_CLASSES}>
          trang sản phẩm
        </Link>{" "}
        để lọc theo danh mục, khoảng giá và tình trạng còn hàng. Bạn cũng có thể xem sản phẩm theo{" "}
        <Link href="/categories" className={LINK_CLASSES}>
          danh mục
        </Link>
        .
      </>
    ),
  },
  {
    title: "Giá và tình trạng hàng",
    content:
      "Giá hiển thị bằng đồng Việt Nam. Nhãn “Còn hàng” hoặc “Hết hàng” trên từng sản phẩm cho biết cửa hàng hiện có sẵn sản phẩm hay không.",
  },
  {
    title: "Đặt hàng",
    content:
      "Đăng nhập, thêm sản phẩm vào giỏ hàng, sau đó chọn địa chỉ nhận hàng và đặt hàng ở trang thanh toán. Bạn có thể nhập mã giảm giá nếu có. Bạn có thể trả tiền mặt khi nhận hàng, hoặc chuyển khoản ngân hàng khi trang thanh toán có lựa chọn này. Đơn đã đặt nằm trong mục “Đơn hàng của tôi” và có thể hủy khi cửa hàng chưa xác nhận.",
  },
  {
    title: "Địa chỉ tiệm",
    content: (
      <>
        <p>{SITE.address}</p>
        <p>(Địa chỉ cũ: {SITE.formerAddress})</p>
      </>
    ),
  },
  {
    title: "Liên hệ",
    content: (
      <>
        Đăng nhập và <OpenChatButton className={LINK_CLASSES}>nhắn tin cho cửa hàng</OpenChatButton>
        . Khi cửa hàng trả lời, bạn nhận được thông báo ngay trên trang đang xem. Bạn cũng có thể
        gọi{" "}
        <a href={`tel:${SITE.phone}`} className={LINK_CLASSES}>
          {SITE.phoneLabel}
        </a>
        , nhắn qua{" "}
        <a href={SITE.facebookUrl} target="_blank" rel="noreferrer" className={LINK_CLASSES}>
          Facebook của tiệm
        </a>{" "}
        hoặc{" "}
        <a href={SITE.mapUrl} target="_blank" rel="noreferrer" className={LINK_CLASSES}>
          xem đường đến tiệm trên Google Maps
        </a>
        .
      </>
    ),
  },
];

export default function SupportPage() {
  return (
    <InfoPage
      title="Hỗ trợ khách hàng"
      intro={`Một số hướng dẫn để bạn sử dụng ${SITE.name} dễ dàng hơn.`}
      sections={SECTIONS}
    />
  );
}
