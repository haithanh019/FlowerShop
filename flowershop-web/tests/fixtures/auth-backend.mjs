import { createServer } from "node:https";
import { readFileSync } from "node:fs";
import { inspectFixtureToken } from "./auth-fixture.mjs";
import { readCatalogFixture } from "./catalog-fixture.mjs";

// Offline E2E fixture: read-only, local bind, no real accounts or database.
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
        result.status === 200
          ? role === "Customer"
            ? { userId: result.userId }
            : { value: [] }
          : {},
      ),
    );
  },
);
server.listen(3101, "127.0.0.1");
