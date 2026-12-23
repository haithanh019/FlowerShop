// @vitest-environment node
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import {
  DELIVERY_PROVINCE,
  FREE_SHIPPING_FROM,
  MAX_SHIPPING_FEE,
  REDUCED_SHIPPING_FEE,
  REDUCED_SHIPPING_FROM,
} from "@/constants/shipping";

const settings = new URL("../../../FlowerShop.API/appsettings.json", import.meta.url);

it("shows the same delivery fees and area as the Backend settings", () => {
  const { Province, Fee, Tiers } = JSON.parse(readFileSync(settings, "utf8")).Shipping;
  expect(DELIVERY_PROVINCE).toBe(Province);
  // The policy page describes exactly these two steps.
  expect(Tiers.map(({ From, Fee }) => [Number(From), Number(Fee)])).toEqual([
    [REDUCED_SHIPPING_FROM, REDUCED_SHIPPING_FEE],
    [FREE_SHIPPING_FROM, 0],
  ]);
  expect(MAX_SHIPPING_FEE).toBe(Number(Fee));
});
