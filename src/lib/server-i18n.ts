import { createTranslator } from "next-intl";
import tr from "../../messages/tr.json";
import en from "../../messages/en.json";
import { toAppLocale, type AppLocale } from "@/lib/locale";

const MESSAGES = { tr, en } as const;

/**
 * İstek bağlamı olmadan (cron, e-posta) çeviri yapmak için. Kullanıcının kayıtlı
 * diline göre "Notifications" metinlerini döndürür.
 */
export function getNotificationTranslator(locale: unknown) {
  const appLocale: AppLocale = toAppLocale(locale);
  return {
    locale: appLocale,
    t: createTranslator({
      locale: appLocale,
      messages: MESSAGES[appLocale],
      namespace: "Notifications",
    }),
  };
}

/** HTML e-postalara kullanıcı verisi (görev başlığı, proje adı...) eklerken kaçış yapar. */
export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
