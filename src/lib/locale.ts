// Desteklenen diller için tek kaynak. i18n/routing.ts de buradan okur.
// Bu dosya sunucu tarafında (cron, e-posta) da kullanıldığı için istemci
// navigasyon koduna bağımlı olmamalıdır.
export const SUPPORTED_LOCALES = ["tr", "en"] as const;
export const DEFAULT_LOCALE = "tr";

export type AppLocale = (typeof SUPPORTED_LOCALES)[number];

export function isAppLocale(value: unknown): value is AppLocale {
  return typeof value === "string" && (SUPPORTED_LOCALES as readonly string[]).includes(value);
}

/** Veritabanından gelen veya bilinmeyen bir değeri desteklenen bir dile çevirir. */
export function toAppLocale(value: unknown): AppLocale {
  return isAppLocale(value) ? value : DEFAULT_LOCALE;
}
