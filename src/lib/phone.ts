/** Telefonu E.164 biçimine (+905551234567) çevirir; geçersizse null döner. */
export function normalizePhone(input: string | null | undefined): string | null {
  if (!input) return null;
  let v = input.trim().replace(/[\s().-]/g, "");
  if (v.startsWith("00")) v = `+${v.slice(2)}`;
  return /^\+[1-9]\d{7,14}$/.test(v) ? v : null;
}
