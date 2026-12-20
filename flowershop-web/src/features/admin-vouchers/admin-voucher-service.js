import { DISCOUNT_TYPE, VOUCHER_AVAILABILITY_STATUS } from "@/constants/enums";
import { isCount, mapPage } from "@/lib/api/page-dto";
import { requestPrivateApi } from "@/lib/api/private-client";
import { isAmount, isGuid, isNonBlankString, isRecord } from "@/lib/odata/odata-dto";
import { privateQueryKey } from "@/lib/query/private-cache";
import { parseApiDateTime } from "@/utils/date-time";

const PAGE_SIZE = 10;
const isOptional = (value, isValid) => value === null || isValid(value);

export function mapAdminVoucher(value) {
  const voucher = value?.voucher;
  if (
    !isRecord(voucher) ||
    !isGuid(voucher.voucherId) ||
    !isNonBlankString(voucher.code) ||
    !Object.values(DISCOUNT_TYPE).includes(voucher.discountType) ||
    !Object.values(VOUCHER_AVAILABILITY_STATUS).includes(value.status) ||
    !isAmount(voucher.discountValue) ||
    !isAmount(voucher.minOrderAmount) ||
    !isOptional(voucher.maxDiscountAmount, isAmount) ||
    !isOptional(voucher.usageLimit, isCount) ||
    !isOptional(voucher.perUserLimit, isCount) ||
    !isCount(voucher.usedCount) ||
    typeof voucher.isActive !== "boolean"
  ) {
    throw new TypeError("Invalid admin voucher from the API");
  }
  parseApiDateTime(voucher.startAtUtc);
  parseApiDateTime(voucher.endAtUtc);
  return Object.freeze({
    id: voucher.voucherId,
    code: voucher.code,
    description: voucher.description ?? null,
    discountType: voucher.discountType,
    discountValue: voucher.discountValue,
    minOrderAmount: voucher.minOrderAmount,
    maxDiscountAmount: voucher.maxDiscountAmount,
    usageLimit: voucher.usageLimit,
    perUserLimit: voucher.perUserLimit,
    usedCount: voucher.usedCount,
    startAt: voucher.startAtUtc,
    endAt: voucher.endAtUtc,
    isActive: voucher.isActive,
    status: value.status,
  });
}

export function adminVouchersKey(accountId) {
  return privateQueryKey(accountId, "admin-vouchers");
}

export function getAdminVouchersQueryOptions(accountId, { code, type, status, page }) {
  return {
    queryKey: [...adminVouchersKey(accountId), "list", { code, type, status, page }],
    queryFn: async ({ signal }) =>
      mapPage(
        await requestPrivateApi("adminVouchers.list", {
          accountId,
          query: {
            page,
            pageSize: PAGE_SIZE,
            ...(code && { codeKeyword: code }),
            ...(type !== undefined && { discountType: type }),
            ...(status !== undefined && { status }),
          },
          signal,
        }),
        mapAdminVoucher,
      ),
  };
}

export function getAdminVoucherQueryOptions(accountId, voucherId) {
  return {
    queryKey: [...adminVouchersKey(accountId), "detail", voucherId],
    queryFn: async ({ signal }) =>
      mapAdminVoucher(
        await requestPrivateApi("adminVouchers.detail", {
          accountId,
          params: { voucherId },
          signal,
        }),
      ),
  };
}

// Without an id the voucher is created.
export async function saveVoucher(accountId, { voucherId, body }) {
  await requestPrivateApi(voucherId ? "adminVouchers.update" : "adminVouchers.create", {
    accountId,
    params: voucherId ? { voucherId } : undefined,
    body,
  });
}

export async function setVoucherActive(accountId, { voucherId, isActive }) {
  await requestPrivateApi("adminVouchers.updateStatus", {
    accountId,
    params: { voucherId },
    body: { isActive },
  });
}
