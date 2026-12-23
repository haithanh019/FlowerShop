"use client";

import { useQuery } from "@tanstack/react-query";
import { useController } from "react-hook-form";
import FormField from "@/components/forms/form-field";
import Input from "@/components/ui/input";
import Select from "@/components/ui/select";
import { DELIVERY_AREA } from "@/constants/shipping";
import {
  findArea,
  getAreasQueryOptions,
  onlyDeliveryProvince,
} from "@/features/addresses/area-service";

function useAreas(level, parent, select) {
  return useQuery({
    ...getAreasQueryOptions(level, parent?.code),
    enabled: level === undefined || Boolean(parent),
    select,
  });
}

// A list when the names are known, otherwise a text field, so an address can always be written.
function AreaField({
  control,
  name,
  label,
  description,
  autoComplete,
  query,
  manual,
  waitingFor,
  onPick,
}) {
  const {
    field: { value, onChange, onBlur, ref },
    fieldState: { error },
  } = useController({ control, name });
  const picked = findArea(query.data, value);
  const props = { name, ref, onBlur, autoComplete };

  function handlePick(event) {
    onChange(event);
    onPick?.();
  }

  return (
    <FormField label={label} required description={description} error={error?.message}>
      {(field) =>
        manual ? (
          <Input {...props} {...field} value={value} onChange={onChange} />
        ) : (
          <Select
            {...props}
            {...field}
            value={picked?.name ?? value}
            disabled={!query.data}
            onChange={handlePick}
          >
            <option value="">
              {query.data || !query.isFetching
                ? waitingFor && !query.data
                  ? `Chọn ${waitingFor} trước`
                  : `Chọn ${label.toLowerCase()}`
                : "Đang tải..."}
            </option>
            {/* A saved name that is not in the list stays as it is until another one is chosen. */}
            {value && !picked && <option value={value}>{value}</option>}
            {query.data?.map((area) => (
              <option key={area.code} value={area.name}>
                {area.name}
              </option>
            ))}
          </Select>
        )
      }
    </FormField>
  );
}

// Province, then its districts, then their wards. Another province or district empties what follows.
export default function AreaFields({ control, watch, setValue }) {
  const [provinceName, districtName] = watch(["province", "district"]);
  const provinces = useAreas(undefined, undefined, onlyDeliveryProvince);
  const province = findArea(provinces.data, provinceName);
  const districts = useAreas("province", province);
  const district = findArea(districts.data, districtName);
  const wards = useAreas("district", district);

  const isUnknown = (name, query, area) => Boolean(name && query.data && !area);
  const writeDistrict =
    provinces.isError || districts.isError || isUnknown(provinceName, provinces, province);
  const writeWard = writeDistrict || wards.isError || isUnknown(districtName, districts, district);
  const clear = (...names) => names.forEach((name) => setValue(name, "", { shouldDirty: true }));

  return (
    <>
      <AreaField
        control={control}
        name="province"
        label="Tỉnh/Thành phố"
        description={`Tiệm chỉ giao trong ${DELIVERY_AREA}.`}
        autoComplete="address-level1"
        query={provinces}
        manual={provinces.isError}
        onPick={() => clear("district", "ward")}
      />
      <AreaField
        control={control}
        name="district"
        label="Quận/Huyện"
        autoComplete="address-level2"
        query={districts}
        manual={writeDistrict}
        waitingFor="tỉnh/thành phố"
        onPick={() => clear("ward")}
      />
      <AreaField
        control={control}
        name="ward"
        label="Phường/Xã"
        autoComplete="address-level3"
        query={wards}
        manual={writeWard}
        waitingFor="quận/huyện"
      />
    </>
  );
}
