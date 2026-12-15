import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { db } from "@/lib/prisma";
import { getSessionUserId } from "@/lib/project-access";
import { checkRateLimit } from "@/lib/rateLimiter";
import { changePasswordSchema, parseSafe } from "@/lib/validation";

/**
 * @route POST /api/profile/password
 * @desc Oturumdaki kullanıcının şifresini değiştirir. Mevcut şifre doğrulanmadan değiştirilmez.
 *       Hata cevapları istemcide çevrilmek üzere bir `code` taşır.
 */
export async function POST(req: Request) {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ code: "unauthorized" }, { status: 401 });

  // Mevcut şifreyi deneme yanılmayla bulmaya karşı: kullanıcı başına 15 dakikada 5 deneme.
  const limit = await checkRateLimit(`change-password:${userId}`, 5, 15 * 60 * 1000);
  if (limit.limited) return NextResponse.json({ code: "tooManyAttempts" }, { status: 429 });

  const parsed = parseSafe(changePasswordSchema, await req.json().catch(() => null));
  if (!parsed.ok) return NextResponse.json({ code: "invalid" }, { status: 400 });
  const { currentPassword, newPassword } = parsed.data;

  const user = await db.user.findUnique({
    where: { id: userId },
    select: { password: true },
  });

  // Google ile kayıt olan kullanıcının şifresi yoktur; değiştirilecek bir şey yok.
  if (!user?.password) return NextResponse.json({ code: "noPassword" }, { status: 400 });

  if (!(await bcrypt.compare(currentPassword, user.password))) {
    return NextResponse.json({ code: "wrongCurrentPassword" }, { status: 400 });
  }
  if (currentPassword === newPassword) {
    return NextResponse.json({ code: "sameAsCurrent" }, { status: 400 });
  }

  await db.user.update({
    where: { id: userId },
    // sessionVersion artınca bu kullanıcının tüm cihazlardaki oturumları geçersiz olur.
    data: {
      password: await bcrypt.hash(newPassword, 10),
      sessionVersion: { increment: 1 },
    },
  });

  return NextResponse.json({ success: true });
}
