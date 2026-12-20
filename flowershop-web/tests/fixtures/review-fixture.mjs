import { Buffer } from "node:buffer";
import { inspectFixtureToken } from "./auth-fixture.mjs";

// In memory for one Playwright run. Only reviews.spec.js may change it.
const item = {
  orderItemId: "70000000-0000-4000-8000-000000000001",
  orderId: "60000000-0000-4000-8000-000000000001",
  orderCode: "FS-REVIEW",
  productId: "30000000-0000-4000-8000-000000000002",
  productName: "Hoa đã nhận",
  quantity: 1,
  isProductActive: true,
};
let review = null;

export async function handleReviewFixture(request, response, url) {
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
  const page = (items) => ({ items, totalPages: items.length ? 1 : 0 });

  if (url.pathname === "/api/reviews/eligible-items") return send(200, page(review ? [] : [item]));
  if (url.pathname === "/api/reviews/me") return send(200, page(review ? [review] : []));
  if (request.method === "POST") {
    if (review) return send(409, { detail: "REVIEW_ALREADY_EXISTS" });
    review = {
      ...item,
      ...body,
      reviewId: "80000000-0000-4000-8000-000000000001",
      status: 0,
      moderationReason: null,
      createdAtUtc: "2026-12-20T10:08:39Z",
      updatedAtUtc: null,
    };
    return send(201, review);
  }
  if (!review) return send(404, { detail: "REVIEW_NOT_FOUND" });
  if (request.method === "DELETE") {
    review.status = 2;
    return send(204);
  }
  Object.assign(review, body);
  return send(200, review);
}
