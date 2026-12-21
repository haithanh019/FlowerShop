import { notFound } from "next/navigation";
import { findProductBySlug } from "@/features/catalog/catalog-server";
import { parseCatalogSlug } from "@/features/catalog/catalog-slug";
import ProductDetail from "@/features/products/product-detail";
import { productJsonLd } from "@/lib/seo/product-json-ld";
import { canonicalUrl } from "@/lib/seo/site-url";
import { truncateText } from "@/utils/text";
import { SITE } from "@/constants/site";

async function readProduct(params) {
  const slug = parseCatalogSlug((await params).slug);
  const product = slug === null ? null : await findProductBySlug(slug);
  if (product === null) notFound();
  return { slug, product };
}

export async function generateMetadata({ params }) {
  const { slug, product } = await readProduct(params);
  return {
    title: product?.name ?? "Chi tiết sản phẩm",
    description:
      truncateText(product?.description) ||
      (product ? `${product.name} tại ${SITE.name}.` : `Thông tin sản phẩm hoa tại ${SITE.name}.`),
    alternates: canonicalUrl(`/products/${encodeURIComponent(slug)}`),
  };
}

export default async function ProductDetailPage({ params }) {
  const { slug, product } = await readProduct(params);

  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="mx-auto w-full max-w-content px-2 py-4 sm:px-6 sm:py-6"
    >
      {product && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: productJsonLd(product) }}
        />
      )}
      <ProductDetail slug={slug} initialProduct={product} />
    </main>
  );
}
