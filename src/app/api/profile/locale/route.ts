import { NextResponse } from "next/server";
import { db } from "@/lib/prisma";
import { getSessionUserId } from "@/lib/project-access";
import { isAppLocale } from "@/lib/locale";

/**
 * @route PATCH /api/profile/locale
 * @desc Kullanıcının arayüz dilini kaydeder. Bildirimler ve e-postalar bu dilde üretilir.
 */
export async function PATCH(req: Request) {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => null);
  if (!isAppLocale(body?.locale)) {
    return NextResponse.json({ error: "Invalid locale" }, { status: 400 });
  }

  await db.user.update({ where: { id: userId }, data: { locale: body.locale } });
  return NextResponse.json({ locale: body.locale });
}
