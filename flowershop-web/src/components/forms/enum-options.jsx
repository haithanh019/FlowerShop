import { getEnumLabel } from "@/constants/enum-labels";
import { DOMAIN_ENUMS } from "@/constants/enums";

export default function EnumOptions({ name }) {
  return Object.values(DOMAIN_ENUMS[name]).map((value) => (
    <option key={value} value={value}>
      {getEnumLabel(name, value)}
    </option>
  ));
}
