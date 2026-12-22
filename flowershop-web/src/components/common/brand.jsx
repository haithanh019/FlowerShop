import Image from "next/image";
import { SITE } from "@/constants/site";
import { cn } from "@/utils/cn";

// The round picture of the shop's logo and its name. The text around it sets size and color.
export default function Brand({ className = "size-10", nameClassName }) {
  return (
    <>
      <Image
        src="/images/logo.png"
        alt=""
        width={96}
        height={96}
        loading="eager"
        className={cn("shrink-0 rounded-full border-2 border-white", className)}
      />
      <span className={nameClassName}>{SITE.name}</span>
    </>
  );
}
