import { Buffer } from "node:buffer";
import { randomUUID } from "node:crypto";
import { inspectFixtureToken } from "./auth-fixture.mjs";

// In memory for one Playwright run. Only addresses.spec.js may change it.
let addresses = [];

export async function handleAddressFixture(request, response, url) {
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
  const [id, action] = url.pathname.split("/").slice(4);

  if (!id && request.method === "GET") {
    return send(
      200,
      addresses.toSorted((a, b) => b.isDefault - a.isDefault),
    );
  }
  if (!id && request.method === "POST") {
    const created = {
      ...body,
      addressId: randomUUID(),
      isDefault: addresses.length === 0,
      createdAtUtc: "2026-12-01T08:30:00Z",
      updatedAtUtc: null,
    };
    addresses.push(created);
    return send(201, created);
  }
  const current = addresses.find(({ addressId }) => addressId === id);
  if (!current) return send(404, { detail: "ADDRESS_NOT_FOUND" });
  if (request.method === "PUT") return send(200, Object.assign(current, body));
  if (request.method === "PATCH" && action === "default") {
    for (const address of addresses) address.isDefault = address === current;
    return send(200, current);
  }
  if (request.method === "DELETE") {
    addresses = addresses.filter((address) => address !== current);
    if (current.isDefault && addresses[0]) addresses[0].isDefault = true;
    return send(204);
  }
  return send(405, {});
}
