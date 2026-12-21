import { expect, it } from "vitest";
import { shortenOrderCodes } from "@/utils/order-code";

it("keeps the first digits of generated order codes, also inside a text", () => {
  const code = "FS-7e8bbab31bb942358d0f98958d00cdeb";
  expect(shortenOrderCodes(code)).toBe("FS-7E8BBAB3");
  expect(shortenOrderCodes(`Đơn hàng ${code} đã được hủy.`)).toBe(
    "Đơn hàng FS-7E8BBAB3 đã được hủy.",
  );
  expect(shortenOrderCodes("FS-TEST")).toBe("FS-TEST");
});
