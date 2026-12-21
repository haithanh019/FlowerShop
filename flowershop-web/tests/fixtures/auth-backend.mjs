import { createServer } from "node:https";
import { readFileSync } from "node:fs";
import { inspectFixtureToken } from "./auth-fixture.mjs";
import { handleAddressFixture } from "./address-fixture.mjs";
import { handleCartFixture } from "./cart-fixture.mjs";
import { handleReviewFixture } from "./review-fixture.mjs";
import { handleNotificationFixture } from "./notification-fixture.mjs";
import { handleAdminFixture } from "./admin-fixture.mjs";
import { handleAdminCatalog, isAdminCatalog } from "./admin-catalog-fixture.mjs";
import { handleChatFixture } from "./chat-fixture.mjs";
import { readCatalogFixture } from "./catalog-fixture.mjs";

const profile = (userId, changes) => ({
  userId,
  fullName: "Khách Thử Nghiệm",
  email: "customer@example.test",
  phoneNumber: null,
  isEmailVerified: false,
  createdAtUtc: "2026-12-01T08:30:00Z",
  updatedAtUtc: null,
  ...changes,
});

// Echoes the change without storing it, so parallel specs never affect each other.
async function updateProfile(request, response) {
  const token = request.headers.authorization?.replace(/^Bearer /, "") ?? "";
  const { status, userId } = inspectFixtureToken(token, "Customer");
  const chunks = [];
  for await (const chunk of request) chunks.push(chunk);
  const { fullName, phoneNumber } = JSON.parse(Buffer.concat(chunks).toString("utf8"));
  response.writeHead(status, { "Content-Type": "application/json" });
  response.end(JSON.stringify(status === 200 ? profile(userId, { fullName, phoneNumber }) : {}));
}

// Offline E2E fixture: local bind, no real accounts or database.
const server = createServer(
  {
    key: readFileSync(new URL("./auth-fixture-key.pem", import.meta.url)),
    cert: readFileSync(new URL("./auth-fixture-cert.pem", import.meta.url)),
  },
  (request, response) => {
    const url = new URL(request.url, "https://127.0.0.1:3101");
    const catalog = request.method === "GET" && readCatalogFixture(url);
    if (catalog) {
      response.writeHead(200, { "Content-Type": "application/json" });
      response.end(JSON.stringify(catalog));
      return;
    }
    if (url.pathname.startsWith("/api/me/addresses")) {
      void handleAddressFixture(request, response, url);
      return;
    }
    if (/^\/api\/(cart|vouchers|orders)/.test(url.pathname)) {
      void handleCartFixture(request, response, url);
      return;
    }
    if (/^\/api\/(admin\/)?chat\//.test(url.pathname)) {
      void handleChatFixture(request, response, url);
      return;
    }
    if (isAdminCatalog(url)) {
      void handleAdminCatalog(request, response, url);
      return;
    }
    if (url.pathname.startsWith("/api/admin/")) {
      void handleAdminFixture(request, response, url);
      return;
    }
    if (url.pathname.startsWith("/api/notifications")) {
      handleNotificationFixture(request, response, url);
      return;
    }
    if (url.pathname.startsWith("/api/reviews")) {
      void handleReviewFixture(request, response, url);
      return;
    }
    if (url.pathname === "/api/me/profile/email-verification") {
      const token = request.headers.authorization?.replace(/^Bearer /, "") ?? "";
      const { status } = inspectFixtureToken(token, "Customer");
      response.writeHead(request.method === "POST" && status === 200 ? 204 : status);
      response.end();
      return;
    }
    if (request.method === "PUT" && url.pathname === "/api/me/profile") {
      void updateProfile(request, response);
      return;
    }
    const role =
      request.method === "GET" && url.pathname === "/api/me/profile"
        ? "Customer"
        : request.method === "GET" &&
            url.pathname === "/odata/v1/AdminProducts" &&
            url.searchParams.get("$top") === "1" &&
            url.searchParams.get("$select") === "Id"
          ? "Admin"
          : null;
    const result = role
      ? inspectFixtureToken(request.headers.authorization?.replace(/^Bearer /, "") ?? "", role)
      : { status: 404 };
    response.writeHead(result.status, {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    });
    response.end(
      JSON.stringify(
        result.status === 200 ? (role === "Customer" ? profile(result.userId) : { value: [] }) : {},
      ),
    );
  },
);
server.listen(3101, "127.0.0.1");
