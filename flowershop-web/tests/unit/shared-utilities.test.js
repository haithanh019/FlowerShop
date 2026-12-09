// @vitest-environment node
import assert from "node:assert/strict";
import { describe, it } from "vitest";
import { DISPLAY } from "@/constants/display";
import { formatCurrency } from "@/utils/currency";
import { formatDateTime, parseApiDateTime } from "@/utils/date-time";
import { getPagination } from "@/utils/pagination";

const normalized = (value) => value.replace(/\s/g, " ");

describe("currency display", () => {
  it("formats whole VND amounts", () =>
    assert.equal(normalized(formatCurrency(250000)), "250.000 ₫"));
  it("preserves two fractional digits", () =>
    assert.equal(normalized(formatCurrency("250000.25")), "250.000,25 ₫"));
  it("preserves large decimal strings without Number conversion", () =>
    assert.equal(normalized(formatCurrency("9999999999999999.99")), "9.999.999.999.999.999,99 ₫"));
  it("formats zero and signed amounts", () => {
    assert.equal(normalized(formatCurrency(0)), "0 ₫");
    assert.equal(normalized(formatCurrency("-125.50")), "-125,5 ₫");
  });
  it("shows a placeholder only for missing amounts", () => {
    assert.equal(formatCurrency(null), DISPLAY.missingValue);
    assert.equal(formatCurrency(undefined), DISPLAY.missingValue);
  });
  it("rejects nonfinite, unsafe, or overprecision numbers", () => {
    for (const value of [NaN, Infinity, 2 ** 46, 1.123, 0.1 + 0.2])
      assert.throws(() => formatCurrency(value), TypeError);
  });
  it("rejects invalid strings and unsupported types", () => {
    for (const value of ["", "1e3", " 12", "12\n", "1,000", "1.234", "10000000000000000", true, {}])
      assert.throws(() => formatCurrency(value), TypeError);
  });
});

describe("date-time display", () => {
  it("parses UTC timestamps", () =>
    assert.equal(
      parseApiDateTime("2026-12-05T14:30:00Z").toISOString(),
      "2026-12-05T14:30:00.000Z",
    ));
  it("parses explicit offsets to the same instant", () =>
    assert.equal(
      parseApiDateTime("2026-12-05T21:30:00+07:00").toISOString(),
      "2026-12-05T14:30:00.000Z",
    ));
  it("accepts seven fractional digits and truncates to milliseconds", () =>
    assert.equal(
      parseApiDateTime("2026-12-05T14:30:00.1234567Z").toISOString(),
      "2026-12-05T14:30:00.123Z",
    ));
  it("displays a timestamp in Vietnam time regardless of process timezone", () => {
    const result = formatDateTime("2026-12-05T18:30:00Z");
    assert.match(result, /01:30/);
    assert.match(result, /06\/12\/2026/);
  });
  it("accepts valid leap dates", () =>
    assert.equal(parseApiDateTime("2028-02-29T00:00:00Z").getUTCDate(), 29));
  it("rejects missing timezone and date-only values", () => {
    for (const value of ["2026-12-05T14:30:00", "2026-12-05", "", "2026-12-05T14:30:00Z\n"])
      assert.throws(() => parseApiDateTime(value), TypeError);
  });
  it("rejects invalid calendar dates, clocks and offsets", () => {
    for (const value of [
      "2026-02-29T00:00:00Z",
      "2026-12-05T24:00:00Z",
      "2026-12-05T14:30:00+14:01",
      "2026-12-05T14:30:00+07:60",
      "0000-01-01T00:00:00Z",
    ])
      assert.throws(() => parseApiDateTime(value), TypeError);
  });
  it("shows a placeholder for missing dates", () => {
    assert.equal(formatDateTime(null), DISPLAY.missingValue);
    assert.equal(formatDateTime(undefined), DISPLAY.missingValue);
  });
});

describe("pagination metadata", () => {
  it("computes partial last pages", () =>
    assert.deepEqual(getPagination({ page: 1, pageSize: 12, totalCount: 25 }), {
      page: 1,
      pageSize: 12,
      totalCount: 25,
      totalPages: 3,
      hasPrevious: false,
      hasNext: true,
    }));
  it("handles the final page", () => {
    const result = getPagination({ page: 3, pageSize: 12, totalCount: 25 });
    assert.equal(result.hasPrevious, true);
    assert.equal(result.hasNext, false);
  });
  it("represents an empty result without inventing a page", () => {
    const result = getPagination({ totalCount: 0 });
    assert.equal(result.totalPages, 0);
    assert.equal(result.hasNext, false);
  });
  it("keeps missing count unknown rather than zero", () => {
    const result = getPagination();
    assert.equal(result.totalCount, null);
    assert.equal(result.totalPages, null);
    assert.equal(result.hasNext, null);
  });
  it("preserves out-of-range pages for caller recovery", () => {
    const result = getPagination({ page: 9, pageSize: 10, totalCount: 11 });
    assert.equal(result.page, 9);
    assert.equal(result.hasNext, false);
    assert.equal(result.hasPrevious, true);
  });
  it("rejects invalid page, size and total count", () => {
    for (const input of [
      { page: 0 },
      { page: "1" },
      { pageSize: 0 },
      { pageSize: 1.5 },
      { totalCount: -1 },
      { totalCount: Infinity },
      { totalCount: "10" },
    ])
      assert.throws(() => getPagination(input), TypeError);
  });
  it("returns immutable metadata", () => assert.ok(Object.isFrozen(getPagination())));
});
