// @vitest-environment node
import { describe, expect, it } from "vitest";
import { SITE } from "@/constants/site";

describe("SITE configuration", () => {
  it("defines the website identity and Vietnamese locale", () => {
    expect(SITE).toEqual({
      name: "Chi Uôn",
      description: "Tiệm bánh và hoa trực tuyến.",
      locale: "vi",
    });
  });

  it("prevents accidental mutation of site configuration", () => {
    expect(Object.isFrozen(SITE)).toBe(true);
  });
});
