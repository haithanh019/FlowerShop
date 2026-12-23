import InfoPage from "@/components/layouts/info-page";
import OpenChatButton from "@/features/chat/open-chat-button";
import { canonicalUrl } from "@/lib/seo/site-url";
import {
  DELIVERY_AREA,
  FREE_SHIPPING_FROM,
  MAX_SHIPPING_FEE,
  REDUCED_SHIPPING_FEE,
  REDUCED_SHIPPING_FROM,
} from "@/constants/shipping";
import { SITE } from "@/constants/site";
import { formatCurrency } from "@/utils/currency";

export const metadata = {
  title: "Chính sách cửa hàng",
  description: `Khu vực, phí và thời gian giao hàng, hủy đơn, hoàn tiền và đổi trả tại ${SITE.name}.`,
  alternates: canonicalUrl("/policies"),
};

const LINK_CLASSES = "font-semibold text-primary underline underline-offset-4";
const LIST_CLASSES = "grid list-disc gap-1 pl-5";

const phoneLink = (
  <a href={`tel:${SITE.phone}`} className={LINK_CLASSES}>
    {SITE.phoneLabel}
  </a>
);

// The area, the fees and the cancellation are enforced by the Backend. The other delivery rules are
// promises of the shop and change only with its owner.
const SECTIONS = [
  {
    title: "Khu vực và thời gian giao",
    content: (
      <ul className={LIST_CLASSES}>
        <li>Tiệm chỉ giao hàng trong {DELIVERY_AREA} (nay thuộc tỉnh Quảng Trị).</li>
        <li>Giờ giao: 8h đến 20h hằng ngày.</li>
        <li>Hoa đặt trước 16h được giao trong ngày. Bánh cần đặt trước 1 ngày.</li>
        <li>Bạn ghi ngày giờ muốn nhận vào “Ghi chú cho cửa hàng” khi thanh toán.</li>
      </ul>
    ),
  },
  {
    title: "Phí giao hàng",
    content: (
      <>
        <ul className={LIST_CLASSES}>
          <li>
            Đơn dưới {formatCurrency(REDUCED_SHIPPING_FROM)}: {formatCurrency(MAX_SHIPPING_FEE)}.
          </li>
          <li>
            Đơn từ {formatCurrency(REDUCED_SHIPPING_FROM)} đến dưới{" "}
            {formatCurrency(FREE_SHIPPING_FROM)}: {formatCurrency(REDUCED_SHIPPING_FEE)}.
          </li>
          <li>Đơn từ {formatCurrency(FREE_SHIPPING_FROM)}: miễn phí.</li>
        </ul>
        <p className="mt-2">Mức phí tính theo tiền hàng trước khi trừ mã giảm giá.</p>
      </>
    ),
  },
  {
    title: "Khi không gặp người nhận",
    content:
      "Tiệm gọi cho người nhận 2 lần và chờ 10 phút. Nếu phải giao lại, tiệm báo trước và tính thêm phí giao hàng.",
  },
  {
    title: "Hủy đơn và hoàn tiền",
    content:
      "Bạn tự hủy được đơn khi đơn còn “Chờ xác nhận”. Nếu đơn đã hủy mà bạn đã trả tiền, tiệm chuyển khoản hoàn lại cho bạn.",
  },
  {
    title: "Hoa, bánh hỏng hoặc giao sai",
    content: (
      <>
        Trong 2 giờ sau khi nhận, hãy chụp ảnh sản phẩm rồi gọi {phoneLink} hoặc{" "}
        <OpenChatButton className={LINK_CLASSES}>nhắn tin cho tiệm</OpenChatButton>. Tiệm đổi sản
        phẩm mới hoặc hoàn tiền cho bạn.
      </>
    ),
  },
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
