import { expect, it } from "vitest";
import {
  toVoucherFormValues,
  toVoucherRequest,
  voucherSchema,
} from "@/features/admin-vouchers/voucher.schema";

const form = {
  code: " tet-2027 ",
  description: " ",
  discountType: "1",
  discountValue: "10",
  minOrderAmount: "",
  maxDiscountAmount: "50000",
  usageLimit: "",
  perUserLimit: "1",
  startAt: "2026-12-25T08:00",
  endAt: "2027-01-31T23:59",
};
const errorPaths = (change) =>
  voucherSchema.safeParse({ ...form, ...change }).error?.issues.map(({ path }) => path[0]);

it("builds the request in UTC with empty limits as null", () => {
  expect(toVoucherRequest(voucherSchema.parse(form))).toEqual({
    code: "TET-2027",
    isActive: true,
    description: null,
    discountType: 1,
    discountValue: 10,
    minOrderAmount: 0,
    maxDiscountAmount: 50000,
    usageLimit: null,
    perUserLimit: 1,
    startAt: "2026-12-25T01:00:00.000Z",
    endAt: "2027-01-31T16:59:00.000Z",
  });
});

it("never sends a maximum for a fixed discount", () => {
  const values = voucherSchema.parse({ ...form, discountType: "2", discountValue: "50000" });
  expect(toVoucherRequest(values).maxDiscountAmount).toBeNull();
});

it("refuses values the Backend would refuse, and grouped numbers", () => {
  expect(errorPaths({ code: "mã" })).toEqual(["code"]);
  expect(errorPaths({ discountValue: "101" })).toEqual(["discountValue"]);
  expect(errorPaths({ discountValue: "" })).toEqual(["discountValue"]);
  expect(errorPaths({ minOrderAmount: "100.000" })).toEqual(["minOrderAmount"]);
  expect(errorPaths({ usageLimit: "0" })).toEqual(["usageLimit"]);
  expect(errorPaths({ endAt: form.startAt })).toEqual(["endAt"]);
});

it("keeps untouched times exactly and never sends the code of an existing voucher", () => {
  const voucher = {
    code: "QA",
    description: null,
    discountType: 1,
    discountValue: 10,
    minOrderAmount: 0,
    maxDiscountAmount: null,
    usageLimit: null,
    perUserLimit: null,
    startAt: "2026-12-01T01:02:03.456Z",
    endAt: "2026-12-31T01:02:03.456Z",
  };
  const values = toVoucherFormValues(voucher);
  expect(values.startAt).toBe("2026-12-01T08:02");
  const request = toVoucherRequest(
    voucherSchema.parse({ ...values, endAt: "2027-01-31T08:00" }),
    voucher,
  );
  expect(request).not.toHaveProperty("code");
  expect(request).not.toHaveProperty("isActive");
  expect(request.startAt).toBe(voucher.startAt);
  expect(request.endAt).toBe("2027-01-31T01:00:00.000Z");
});
