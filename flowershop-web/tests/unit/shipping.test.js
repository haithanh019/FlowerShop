// @vitest-environment node
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { FREE_SHIPPING_FROM, MAX_SHIPPING_FEE } from "@/constants/shipping";

const settings = new URL("../../../FlowerShop.API/appsettings.json", import.meta.url);

it("shows the same delivery fees as the Backend settings", () => {
  const { Fee, Tiers } = JSON.parse(readFileSync(settings, "utf8")).Shipping;
  const free = Tiers.find(({ Fee }) => Number(Fee) === 0);
  expect(FREE_SHIPPING_FROM).toBe(Number(free.From));
  expect(MAX_SHIPPING_FEE).toBe(Number(Fee));
});
