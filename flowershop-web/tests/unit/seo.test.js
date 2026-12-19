import { describe, expect, it } from "vitest";
import { parseCatalogSlug } from "@/features/catalog/catalog-slug";
import { productJsonLd } from "@/lib/seo/product-json-ld";
import { getSiteOrigin } from "@/lib/seo/site-url";
import { truncateText } from "@/utils/text";

const product = {
  name: "Bó hồng",
  description: null,
  price: 450000,
  isInStock: false,
  averageRating: null,
  reviewCount: 0,
};

describe("getSiteOrigin", () => {
  it("accepts only an exact origin", () => {
    expect(getSiteOrigin({ AUTH_APP_ORIGIN: "https://shop.example" })).toBe("https://shop.example");
    for (const value of [undefined, "", "shop.example", "https://shop.example/", "https://a/b"]) {
      expect(getSiteOrigin({ AUTH_APP_ORIGIN: value })).toBeUndefined();
    }
  });
});

describe("parseCatalogSlug", () => {
  it("decodes a stored slug and rejects impossible ones", () => {
    expect(parseCatalogSlug("hoa-hong")).toBe("hoa-hong");
    expect(parseCatalogSlug(encodeURIComponent("hoa-cưới"))).toBe("hoa-cưới");
    for (const value of ["", "%E1%BB", "%01", "%20a", "a".repeat(251)]) {
      expect(parseCatalogSlug(value)).toBeNull();
    }
  });
});

describe("truncateText", () => {
  it("collapses whitespace and cuts at a word boundary", () => {
    expect(truncateText(null)).toBe("");
    expect(truncateText(" Hoa\n tươi ")).toBe("Hoa tươi");
    expect(truncateText("Hoa tươi mỗi ngày", 10)).toBe("Hoa tươi…");
    expect(truncateText("a".repeat(200))).toHaveLength(160);
  });
});

describe("productJsonLd", () => {
  it("omits missing facts and never closes its script tag", () => {
    const bare = JSON.parse(productJsonLd(product));
    expect(bare).not.toHaveProperty("description");
    expect(bare).not.toHaveProperty("aggregateRating");
    expect(bare.offers).toMatchObject({
      price: 450000,
      priceCurrency: "VND",
      availability: "https://schema.org/OutOfStock",
    });
    const rated = productJsonLd({
      ...product,
      description: "</script>",
      averageRating: 4.5,
      reviewCount: 2,
    });
    expect(rated).not.toContain("<");
    expect(JSON.parse(rated)).toMatchObject({
      description: "</script>",
      aggregateRating: { ratingValue: 4.5, reviewCount: 2 },
    });
  });
});
