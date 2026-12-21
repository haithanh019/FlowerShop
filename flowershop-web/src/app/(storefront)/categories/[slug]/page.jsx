import { notFound } from "next/navigation";
import { findCategoryBySlug } from "@/features/catalog/catalog-server";
import { parseCatalogSlug } from "@/features/catalog/catalog-slug";
import CategoryDetail from "@/features/categories/category-detail";
import { buildProductsHref, parseProductParams } from "@/features/products/product-params";
import { canonicalUrl } from "@/lib/seo/site-url";
import { truncateText } from "@/utils/text";
import { SITE } from "@/constants/site";

async function readCategory(params) {
  const slug = parseCatalogSlug((await params).slug);
  const category = slug === null ? null : await findCategoryBySlug(slug);
  if (category === null) notFound();
  return { slug, category };
}

export async function generateMetadata({ params, searchParams }) {
  const { slug, category } = await readCategory(params);
  const { page } = parseProductParams(await searchParams);
  return {
    title: category?.name ?? "Chi tiết danh mục",
    description:
      truncateText(category?.description) ||
      (category
        ? `Các sản phẩm thuộc danh mục ${category.name} tại ${SITE.name}.`
        : `Thông tin danh mục hoa tại ${SITE.name}.`),
    alternates: canonicalUrl(
      buildProductsHref(`/categories/${encodeURIComponent(slug)}`, { page }),
    ),
  };
}

export default async function CategoryDetailPage({ params, searchParams }) {
  const { slug, category } = await readCategory(params);
  const { page } = parseProductParams(await searchParams);

  return (
    <main id="main-content" tabIndex={-1}>
      <CategoryDetail slug={slug} page={page} initialCategory={category} />
    </main>
  );
}
