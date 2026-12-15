import crypto from "crypto";

/** Davet linklerinin geçerlilik süresi. */
export const INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000;

/** Linke konacak tahmin edilemez ham anahtar (256 bit). */
export function generateInviteToken(): string {
  return crypto.randomBytes(32).toString("base64url");
}

/** Veritabanında ham anahtar yerine bu özet saklanır; DB sızsa bile linkler kullanılamaz. */
export function hashInviteToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}
