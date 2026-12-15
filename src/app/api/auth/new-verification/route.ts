// app/api/auth/new-verification/route.ts

import { NextResponse } from "next/server";
import { db } from "@/lib/prisma";
import { checkRateLimit } from "@/lib/rateLimiter";
import { getClientIp } from "@/lib/request";
import { newVerificationSchema, parseSafe } from "@/lib/validation";

// 6 haneli kod deneme yanılmaya karşı korunmalı: e-posta başına 15 dakikada 5 deneme.
const EMAIL_LIMIT = { points: 5, windowMs: 15 * 60 * 1000 };
const IP_LIMIT = { points: 30, windowMs: 60 * 60 * 1000 };

export async function POST(req: Request) {
  try {
    const raw = await req.json();
    const parsed = parseSafe(newVerificationSchema, raw);
    if (!parsed.ok) return NextResponse.json({ error: "Geçersiz veya hatalı kod." }, { status: 400 });
    const email = parsed.data.email.toLowerCase();
    const { token } = parsed.data;

    const [ipCheck, emailCheck] = await Promise.all([
      checkRateLimit(`verify:ip:${getClientIp(req)}`, IP_LIMIT.points, IP_LIMIT.windowMs),
      checkRateLimit(`verify:email:${email}`, EMAIL_LIMIT.points, EMAIL_LIMIT.windowMs),
    ]);
    if (ipCheck.limited || emailCheck.limited) {
      return NextResponse.json(
        { error: "Çok fazla deneme yaptınız. Lütfen daha sonra tekrar deneyin." },
        { status: 429 },
      );
    }

    // 1. Kod, bu e-postaya ait olmalı
    const existingToken = await db.verificationToken.findFirst({
      where: { email: { equals: email, mode: "insensitive" }, token },
    });

    if (!existingToken) {
      return NextResponse.json(
        { error: "Geçersiz veya hatalı kod." },
        { status: 404 }
      );
    }

    // 2. Süresi dolmuş mu?
    if (new Date(existingToken.expires) < new Date()) {
      return NextResponse.json(
        { error: "Kodun süresi dolmuş." },
        { status: 400 }
      );
    }

    // 3. Kullanıcıyı bul
    const existingUser = await db.user.findUnique({
      where: { email: existingToken.email },
    });

    if (!existingUser) {
      return NextResponse.json(
        { error: "Kullanıcı bulunamadı." },
        { status: 404 }
      );
    }

    // 4. Kullanıcıyı onayla ve kodu sil (bir daha kullanılmasın)
    await db.$transaction([
      db.user.update({
        where: { id: existingUser.id },
        data: { emailVerified: new Date() },
      }),
      db.verificationToken.delete({
        where: { id: existingToken.id },
      }),
    ]);

    return NextResponse.json({ success: "E-posta başarıyla doğrulandı!" });
  } catch (error) {
    console.error("E-posta doğrulama hatası:", error);
    return NextResponse.json({ error: "Sunucu hatası." }, { status: 500 });
  }
}
