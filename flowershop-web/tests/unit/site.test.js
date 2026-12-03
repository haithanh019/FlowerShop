// @vitest-environment node
import { describe, expect, it } from "vitest";
import { SITE } from "@/constants/site";

describe("SITE configuration", () => {
  it("defines the website identity and Vietnamese locale", () => {
    expect(SITE).toEqual({
      name: "FlowerShop",
      description: "Cửa hàng hoa trực tuyến.",
      locale: "vi",
    });
  });

  it("prevents accidental mutation of site configuration", () => {
    expect(Object.isFrozen(SITE)).toBe(true);
  });
});
