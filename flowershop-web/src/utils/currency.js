import { DISPLAY } from "../constants/display";

const DECIMAL = /^-?(?:0|[1-9]\d{0,15})(?:\.\d{1,2})?$/;
const formatter = new Intl.NumberFormat(DISPLAY.locale, {
  style: "currency",
  currency: DISPLAY.currency,
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

// Display only. Decimal strings preserve precision; never recompute server totals here.
export function formatCurrency(value) {
  if (value === null || value === undefined) return DISPLAY.missingValue;
  if (typeof value === "number") {
    // Conservative bound: representable Number spacing must remain below one cent.
    if (!Number.isFinite(value) || Math.abs(value) >= 2 ** 46) {
      throw new TypeError("Currency number is outside the supported display range");
    }
    value = String(value);
  }
  if (typeof value !== "string" || value !== value.trim() || !DECIMAL.test(value)) {
    throw new TypeError("Expected a decimal currency value with at most two fractional digits");
  }
  // Modern Intl accepts decimal strings without conversion to Number.
  return formatter.format(value);
}
