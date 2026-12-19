import { Buffer } from "node:buffer";
import { randomUUID } from "node:crypto";
import { inspectFixtureToken } from "./auth-fixture.mjs";

const STOCK = 5;
const PRICE = 450000;
// In memory for one Playwright run. Only cart.spec.js may change it.
let items = [];

const total = (values) => values.reduce((sum, value) => sum + value, 0);

export async function handleCartFixture(request, response, url) {
  function send(status, data) {
    response.writeHead(status, status === 204 ? {} : { "Content-Type": "application/json" });
    response.end(status === 204 ? undefined : JSON.stringify(data));
  }
  const token = request.headers.authorization?.replace(/^Bearer /, "") ?? "";
  const { status } = inspectFixtureToken(token, "Customer");
  if (status !== 200) return send(status, {});

  const chunks = [];
  for await (const chunk of request) chunks.push(chunk);
  const body = chunks.length ? JSON.parse(Buffer.concat(chunks).toString("utf8")) : null;

  if (request.method === "GET") {
    return send(200, {
      cartId: null,
      items: items.map((item) => ({ ...item, lineTotal: PRICE * item.quantity })),
      totalQuantity: total(items.map(({ quantity }) => quantity)),
      subtotal: total(items.map(({ quantity }) => PRICE * quantity)),
    });
  }
  if (request.method === "POST") {
    const current = items.find(({ productId }) => productId === body.productId);
    const quantity = (current?.quantity ?? 0) + body.quantity;
    if (quantity > STOCK) return send(409, { detail: "INSUFFICIENT_STOCK" });
    if (current) current.quantity = quantity;
    else {
      items.push({
        id: randomUUID(),
        productId: body.productId,
        productName: "Sản phẩm trong giỏ",
        productSlug: "seo-san-pham-2",
        primaryImageUrl: null,
        unitPrice: PRICE,
        quantity,
        isAvailable: true,
      });
    }
    return send(204);
  }
  const current = items.find(({ id }) => id === url.pathname.split("/").at(-1));
  if (!current) return send(404, { detail: "CART_ITEM_NOT_FOUND" });
  if (request.method === "PUT") {
    if (body.quantity > STOCK) return send(409, { detail: "INSUFFICIENT_STOCK" });
    current.quantity = body.quantity;
  } else items = items.filter((item) => item !== current);
  return send(204);
}
