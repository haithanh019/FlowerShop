import { requestPrivateApi } from "@/lib/api/private-client";
import { isGuid, isNonBlankString, isRecord } from "@/lib/odata/odata-dto";
import { privateQueryKey } from "@/lib/query/private-cache";
import { ADDRESS_FIELDS } from "./address.schema";

export function mapAddress(value) {
  const postalCode = value?.postalCode ?? null;
  if (
    !isRecord(value) ||
    !isGuid(value.addressId) ||
    typeof value.isDefault !== "boolean" ||
    !(postalCode === null || typeof postalCode === "string") ||
    !ADDRESS_FIELDS.every((field) => field === "postalCode" || isNonBlankString(value[field]))
  ) {
    throw new TypeError("Invalid address response from the API");
  }
  return Object.freeze({
    id: value.addressId,
    ...Object.fromEntries(ADDRESS_FIELDS.map((field) => [field, value[field]])),
    postalCode,
    isDefault: value.isDefault,
  });
}

export function mapAddressList(value) {
  if (!Array.isArray(value)) throw new TypeError("Invalid address list from the API");
  return Object.freeze(value.map(mapAddress));
}

export function getAddressesQueryOptions(accountId) {
  return {
    queryKey: privateQueryKey(accountId, "addresses.list"),
    queryFn: async ({ signal }) =>
      mapAddressList(await requestPrivateApi("addresses.list", { accountId, signal })),
  };
}

export async function saveAddress(accountId, { id, values }) {
  return mapAddress(
    id
      ? await requestPrivateApi("addresses.update", {
          accountId,
          params: { addressId: id },
          body: values,
        })
      : await requestPrivateApi("addresses.create", { accountId, body: values }),
  );
}

export async function removeAddress(accountId, id) {
  await requestPrivateApi("addresses.remove", { accountId, params: { addressId: id } });
}

export async function setDefaultAddress(accountId, id) {
  return mapAddress(
    await requestPrivateApi("addresses.setDefault", { accountId, params: { addressId: id } }),
  );
}
