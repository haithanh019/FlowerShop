import { DELIVERY_PROVINCE } from "@/constants/shipping";
import { fetchJson } from "@/lib/api/fetch-json";
import { isNonBlankString, isRecord } from "@/lib/odata/odata-dto";
import { slugify } from "@/utils/text";

export function mapAreas(value) {
  if (
    !Array.isArray(value) ||
    !value.every(
      (area) => isRecord(area) && Number.isInteger(area.code) && isNonBlankString(area.name),
    )
  ) {
    throw new TypeError("Invalid list of areas from the API");
  }
  return Object.freeze(value.map(({ code, name }) => Object.freeze({ code, name })));
}

// Without a level, all provinces; otherwise the parts of one province or district.
export function getAreasQueryOptions(level, code) {
  return {
    queryKey: ["areas", level ?? "all", code ?? null],
    queryFn: async ({ signal }) => {
      const { status, data } = await fetchJson(
        level ? `/api/provinces?${level}=${code}` : "/api/provinces",
        { method: "GET", headers: { Accept: "application/json" }, signal, credentials: "omit" },
      );
      if (status !== 200) throw new Error("The list of areas is not available");
      return mapAreas(data);
    },
    staleTime: Infinity,
    retry: 1,
  };
}

const shortName = (name) =>
  slugify(name).replace(/^(tinh|thanh-pho|tp|quan|huyen|thi-xa|thi-tran|phuong|xa)-/, "");

// Addresses written by hand say "TP. Hồ Chí Minh" or "Bến Nghé". Such a name counts only when it
// fits one area: Cao Lãnh is a city and also a district.
export function findArea(areas, name) {
  if (!areas || !name) return undefined;
  const exact = areas.find((area) => area.name === name);
  if (exact) return exact;
  const similar = areas.filter((area) => shortName(area.name) === shortName(name));
  return similar.length === 1 ? similar[0] : undefined;
}

export const isDeliveryProvince = (name) => Boolean(findArea([{ name: DELIVERY_PROVINCE }], name));

export const onlyDeliveryProvince = (areas) => areas.filter(({ name }) => isDeliveryProvince(name));
