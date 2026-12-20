import { requestPrivateApi } from "@/lib/api/private-client";
import { isDateTime, isGuid, isNonBlankString, isRecord } from "@/lib/odata/odata-dto";
import { privateQueryKey } from "@/lib/query/private-cache";

export function mapProfile(value) {
  const phoneNumber = value?.phoneNumber ?? null;
  if (
    !isRecord(value) ||
    !isGuid(value.userId) ||
    !isNonBlankString(value.fullName) ||
    !isNonBlankString(value.email) ||
    typeof value.isEmailVerified !== "boolean" ||
    !(phoneNumber === null || typeof phoneNumber === "string") ||
    !isDateTime(value.createdAtUtc)
  ) {
    throw new TypeError("Invalid profile response from the API");
  }
  return Object.freeze({
    fullName: value.fullName,
    email: value.email,
    isEmailVerified: value.isEmailVerified,
    phoneNumber,
    createdAt: value.createdAtUtc,
  });
}

export function getProfileQueryOptions(accountId) {
  return {
    queryKey: privateQueryKey(accountId, "profile.get"),
    queryFn: async ({ signal }) =>
      mapProfile(await requestPrivateApi("profile.get", { accountId, signal })),
  };
}

export function resendVerification(accountId) {
  return requestPrivateApi("profile.resendVerification", { accountId });
}

export async function updateProfile(accountId, body) {
  return mapProfile(await requestPrivateApi("profile.update", { accountId, body }));
}
