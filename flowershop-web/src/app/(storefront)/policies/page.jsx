import RoutePlaceholder from "@/components/layouts/route-placeholder";

export const metadata = { title: "Chính sách cửa hàng" };

export default function PoliciesPage() {
  return (
    <RoutePlaceholder title="Chính sách cửa hàng">
      <p className="mt-3 text-sm text-muted">
        Chính sách giao hàng, đổi trả và bảo mật sẽ được bổ sung sau khi được xác nhận.
      </p>
    </RoutePlaceholder>
  );
}
