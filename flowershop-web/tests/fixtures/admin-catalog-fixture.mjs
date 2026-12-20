import { respondAsAdmin } from "./admin-fixture.mjs";

// In memory for one Playwright run. Only admin-*.spec.js files may change it.
const products = [];
const images = [];
const IMAGE_ID = "65000000-0000-4000-8000-00000000000";

const toOData = ({ images: _images, ...product }) =>
  Object.fromEntries(
    Object.entries(product).map(([key, value]) => [key[0].toUpperCase() + key.slice(1), value]),
  );

// The session check of the BFF reads the same collection with $select=Id and keeps its own answer.
export function isAdminCatalog({ pathname, searchParams }) {
  return (
    /^\/api\/(admin\/)?(products|categories)/.test(pathname) ||
    (pathname.startsWith("/odata/v1/AdminProducts") && searchParams.get("$select") !== "Id")
  );
}

function handleImages({ method, imageId, action, body }) {
  if (method === "GET") return [200, images];
  if (method === "POST") {
    if (!body.includes('name="file"')) return [400, { errors: { file: ["IMAGE_REQUIRED"] } }];
    const id = `${IMAGE_ID}${images.length + 1}`;
    images.push({ id, imageUrl: `https://127.0.0.1:3101/${id}`, isPrimary: !images.length });
    return [201, images.at(-1)];
  }
  if (imageId === "order") {
    images.sort((a, b) => body.imageIds.indexOf(a.id) - body.imageIds.indexOf(b.id));
  } else if (action === "primary") {
    for (const image of images) image.isPrimary = image.id === imageId;
  } else {
    images.splice(
      images.findIndex(({ id }) => id === imageId),
      1,
    );
  }
  return [204];
}

function handleProducts({ method, id, resource, imageId, action, body }) {
  if (method === "POST" && !id) {
    const created = { id: "64000000-0000-4000-8000-000000000001", ...body };
    products.push(created);
    return [201, created];
  }
  const product = products.find((item) => item.id === id);
  if (!product) return [404, { detail: "PRODUCT_NOT_FOUND" }];
  if (resource === "images") return handleImages({ method, imageId, action, body });
  if (resource === "stock") {
    product.stockQuantity += imageId === "increase" ? body.quantity : -body.quantity;
    return [204];
  }
  return [200, Object.assign(product, body)];
}

export function handleAdminCatalog(request, response, url) {
  const { pathname } = url;
  return respondAsAdmin(request, response, (body) => {
    const key = /\((.+)\)$/.exec(pathname)?.[1];
    if (key) {
      const product = products.find(({ id }) => id === key);
      return product ? [200, toOData(product)] : [404, {}];
    }
    if (pathname.startsWith("/odata/")) {
      return [200, { value: products.map(toOData), "@odata.count": products.length }];
    }
    const [collection, id, resource, imageId, action] = pathname
      .replace("/api/admin/", "/api/")
      .split("/")
      .slice(2);
    if (collection === "products") {
      return handleProducts({ method: request.method, id, resource, imageId, action, body });
    }
    if (request.method === "DELETE") return [409, { detail: "CATEGORY_HAS_PRODUCTS" }];
    return [id ? 200 : 201, { id: id ?? "66000000-0000-4000-8000-000000000001", ...body }];
  });
}
