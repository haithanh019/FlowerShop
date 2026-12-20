import Link from "next/link";
import { getButtonClasses } from "./button-styles";

export default function ButtonLink({ variant, size, className, ...props }) {
  return <Link {...props} className={getButtonClasses({ variant, size, className })} />;
}
