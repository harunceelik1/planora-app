import createMiddleware from "next-intl/middleware";
import { DEFAULT_LOCALE, SUPPORTED_LOCALES } from "@/lib/locale";

export default createMiddleware({
  // Desteklenen diller (tek kaynak: lib/locale.ts)
  locales: SUPPORTED_LOCALES,

  // Varsayılan dil (URL'de dil yoksa buna yönlendirir)
  defaultLocale: DEFAULT_LOCALE,

  // Dil önekini (prefix) her zaman göster (örn: /tr/main...)
  // 'as-needed' yaparsan varsayılan dilde (tr) gizler.
  localePrefix: "always",
});

export const config = {
  // Sadece bu yollarla eşleşen istekleri middleware'e sok
  // api, _next, static dosyalar hariç her şeyi yakala
  matcher: ["/((?!api|_next|.*\\..*).*)"],
};
