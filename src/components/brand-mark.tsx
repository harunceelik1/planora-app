import Image from "next/image";

import { cn } from "@/lib/utils";

/**
 * Planora logosu (P ve camgöbeği ok). Koyu temada koyu arduvaz P görünmez olacağı için
 * işaret beyaza çevrilir. withName ile yanına display yazı tipinde ad eklenir.
 */
export function BrandMark({
  withName = true,
  className,
  markClassName,
}: {
  withName?: boolean;
  className?: string;
  markClassName?: string;
}) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <Image
        src="/images/logo-mark.png"
        alt=""
        width={95}
        height={128}
        priority
        className={cn("h-7 w-auto dark:brightness-0 dark:invert", markClassName)}
      />
      {withName && (
        <span className="font-display text-[1.45rem] font-extrabold leading-none tracking-[-0.01em] [font-stretch:72%]">
          Planora
        </span>
      )}
    </span>
  );
}

export default BrandMark;
