/**
 * Girişten sonra dönülecek adresi doğrular. Sadece site içi göreli yollara izin verir;
 * "https://kotu-site.com" veya "//kotu-site.com" gibi dış adresler açık yönlendirmeye
 * yol açacağı için reddedilir.
 */
export function safeCallbackUrl(raw: string | null | undefined, fallback = "/"): string {
  if (!raw) return fallback;
  if (!raw.startsWith("/") || raw.startsWith("//") || raw.startsWith("/\\")) return fallback;
  return raw;
}

/** Verilen yola, geçerliyse callbackUrl parametresini ekler. */
export function withCallbackUrl(path: string, callbackUrl: string | null | undefined): string {
  const safe = safeCallbackUrl(callbackUrl, "");
  if (!safe) return path;
  const sep = path.includes("?") ? "&" : "?";
  return `${path}${sep}callbackUrl=${encodeURIComponent(safe)}`;
}
