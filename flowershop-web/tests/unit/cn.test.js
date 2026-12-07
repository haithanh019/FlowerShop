// @vitest-environment node
import { describe, expect, it } from "vitest";
import { cn } from "@/utils/cn";

describe("class name helper", () => {
  it("joins non-empty strings in order", () => {
    expect(cn("a", null, false, "", " ", undefined, "b")).toBe("a b");
  });
  it("does not perform Tailwind class merging", () => {
    expect(cn("px-2", "px-4")).toBe("px-2 px-4");
  });
});
