import InfoPage from "@/components/layouts/info-page";
import { canonicalUrl } from "@/lib/seo/site-url";
import { SITE } from "@/constants/site";

export const metadata = {
  title: "Chính sách cửa hàng",
  description: `Thông tin về đánh giá sản phẩm, tài khoản và các chính sách của ${SITE.name}.`,
  alternates: canonicalUrl("/policies"),
};

// State only rules the system enforces today. Business policies wait for the shop owner.
const SECTIONS = [
  {
    title: "Đánh giá sản phẩm",
    content:
      "Chỉ khách hàng có đơn đã giao mới được đánh giá sản phẩm trong đơn đó. Đánh giá công khai không hiển thị tên người viết.",
  },
  {
    title: "Tài khoản và phiên đăng nhập",
    content:
      "Website dùng một cookie để giữ phiên đăng nhập của bạn. Cookie này bị xóa khi bạn đăng xuất.",
  },
  {
    title: "Giao hàng và đổi trả",
    content: "Chính sách giao hàng và đổi trả sẽ được bổ sung sau khi cửa hàng xác nhận.",
  },
];

export default function PoliciesPage() {
  return (
    <InfoPage
      title="Chính sách cửa hàng"
      intro={`Những quy định đang được áp dụng trên website ${SITE.name}.`}
      sections={SECTIONS}
    />
  );
}
