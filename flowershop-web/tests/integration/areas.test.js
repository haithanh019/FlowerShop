import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { handleAreas } from "@/lib/api/areas";

const read = (query = "") =>
  handleAreas(new Request(`http://localhost:3000/api/provinces${query}`), "https://areas.test/v1/");

beforeEach(() => {
  vi.stubGlobal("fetch", vi.fn());
});

afterEach(() => {
  vi.unstubAllGlobals();
});

it("reads each level and passes only codes and names on", async () => {
  const hue = { code: 46, name: "Tỉnh Thừa Thiên Huế", phone_code: 234 };
  fetch.mockImplementation(async (url) =>
    Response.json(
      String(url).includes("depth=1") ? [hue] : { ...hue, districts: [hue], wards: [hue, hue] },
    ),
  );
  const names = { code: 46, name: "Tỉnh Thừa Thiên Huế" };
  const all = await read();
  expect(await all.json()).toEqual([names]);
  expect(all.headers.get("cache-control")).toBe("public, max-age=86400");
  expect(await (await read("?province=46")).json()).toEqual([names]);
  expect(await (await read("?district=474")).json()).toEqual([names, names]);
  expect(fetch.mock.calls.map(([url]) => String(url))).toEqual([
    "https://areas.test/v1/?depth=1",
    "https://areas.test/v1/p/46?depth=2",
    "https://areas.test/v1/d/474?depth=2",
  ]);
});

it("refuses other questions without calling the service", async () => {
  for (const query of ["?province=../x", "?ward=1", "?province=", "?province=1&district=2"]) {
    expect((await read(query)).status).toBe(400);
  }
  expect(fetch).not.toHaveBeenCalled();
});

it("answers 502 and keeps nothing when the service fails or changes", async () => {
  for (const answer of [
    async () => new Response("down", { status: 500 }),
    async () => Response.json({}),
    async () => {
      throw new TypeError("network");
    },
  ]) {
    fetch.mockImplementation(answer);
    const response = await read("?province=1");
    expect(response.status).toBe(502);
    expect(response.headers.get("cache-control")).toBe("no-store");
  }
});
