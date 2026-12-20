import { expect, it } from "vitest";
import { slugify } from "@/utils/text";

it.each([
  ["Bó Hồng Đỏ", "bo-hong-do"],
  ["  Hoa -- cưới (2027)! ", "hoa-cuoi-2027"],
  ["🌹", ""],
])("turns %s into a link", (value, expected) => {
  expect(slugify(value)).toBe(expected);
});
