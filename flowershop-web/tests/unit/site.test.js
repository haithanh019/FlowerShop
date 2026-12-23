// @vitest-environment node
import { describe, expect, it } from "vitest";
import { SITE } from "@/constants/site";

describe("SITE configuration", () => {
  it("defines the website identity and Vietnamese locale", () => {
    expect(SITE).toEqual({
      name: "Chi Uôn",
      description: "Tiệm bánh và hoa trực tuyến.",
      locale: "vi",
      phone: "0522551166",
      phoneLabel: "0522 551 166",
      address: "Thôn Trung Đức, Xã Đông Trạch, Tỉnh Quảng Trị",
      formerAddress: "Thôn Trung Đức, Xã Đức Trạch, Huyện Bố Trạch, Tỉnh Quảng Bình",
      mapUrl: "https://share.google/nx2ZADWx6vPU8DbHf",
      facebookUrl: "https://www.facebook.com/my.hong.8383",
      zaloUrl: "https://zalo.me/0522551166",
    });
  });

  it("prevents accidental mutation of site configuration", () => {
    expect(Object.isFrozen(SITE)).toBe(true);
  });
});
