import RoutePlaceholder from "@/components/layouts/route-placeholder";
import { normalizeSearchTerm } from "@/utils/navigation";

export const metadata = { title: "Sản phẩm" };

export default async function ProductsPage({ searchParams }) {
  const { q } = await searchParams;
  const keyword = normalizeSearchTerm(q);
  return (
    <RoutePlaceholder title="Sản phẩm">
      {keyword && <p className="mt-3 break-words">Từ khóa: {keyword}</p>}
    </RoutePlaceholder>
  );
}
