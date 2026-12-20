// Offline catalog for server-rendered SEO tests. Slugs outside this list are not answered (404),
// so specs that mock the browser API keep full control of their own data.
const CREATED_AT = "2026-12-01T08:30:00Z";
const category = {
  Id: "20000000-0000-4000-8000-000000000001",
  Name: "Hoa hồng SEO",
  Slug: "seo-hoa-hong",
  Description: null,
  CreatedAt: CREATED_AT,
  UpdatedAt: "2026-12-02T08:30:00Z",
};
const product = (number, overrides) => ({
  Id: `30000000-0000-4000-8000-${String(number).padStart(12, "0")}`,
  Name: `Sản phẩm SEO ${number}`,
  Slug: `seo-san-pham-${number}`,
  Description: null,
  Price: 450000,
  CategoryId: category.Id,
  IsInStock: true,
  CreatedAt: CREATED_AT,
  AverageRating: null,
  ReviewCount: 0,
  ...overrides,
});
const products = [
  product(1, {
    Name: "Bó hồng SEO",
    Slug: "seo-hoa-cưới",
    Description: "Hoa tươi </script><script>alert(1)</script>",
    AverageRating: 4.5,
    ReviewCount: 2,
  }),
  ...Array.from({ length: 20 }, (_, index) => product(index + 2)),
];
const sets = { "/odata/v1/Products": products, "/odata/v1/Categories": [category] };

export function readCatalogFixture(url) {
  const items = sets[url.pathname];
  if (!items) return null;
  const filter = url.searchParams.get("$filter");
  const slug = /^Slug eq '(seo-[^']*)'$/.exec(filter ?? "")?.[1];
  if (filter !== null && slug === undefined) return null;
  const matches = slug === undefined ? items : items.filter((item) => item.Slug === slug);
  const skip = Number(url.searchParams.get("$skip") ?? 0);
  return { value: matches.slice(skip, skip + 20), "@odata.count": matches.length };
}
