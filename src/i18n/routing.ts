import { defineRouting } from "next-intl/routing";
import { createNavigation } from "next-intl/navigation"; // <-- DEĞİŞİKLİK BURADA

import { DEFAULT_LOCALE, SUPPORTED_LOCALES } from "@/lib/locale";

export const routing = defineRouting({
  locales: SUPPORTED_LOCALES,
  defaultLocale: DEFAULT_LOCALE,
});

// createSharedPathnamesNavigation yerine createNavigation kullanıyoruz
export const { Link, redirect, usePathname, useRouter } =
  createNavigation(routing);
