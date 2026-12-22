// The offline catalog does not answer filtered lists. This product exists in it and can be bought.
export function mockHomeProducts(page) {
  const product = {
    Id: "30000000-0000-4000-8000-000000000002",
    Name: "Sản phẩm SEO 2",
    Slug: "seo-san-pham-2",
    Description: null,
    Price: 450000,
    CategoryId: "20000000-0000-4000-8000-000000000001",
    IsInStock: true,
    CreatedAt: "2026-12-01T08:30:00Z",
    AverageRating: 5,
    ReviewCount: 1,
  };
  return page.route("**/api/bff/products.list**", (route) =>
    route.fulfill({ json: { value: [product], "@odata.count": 1 } }),
  );
}
