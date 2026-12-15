import { NextResponse } from "next/server";
import { db } from "@/lib/prisma";
import bcrypt from "bcryptjs";
import { Prisma } from "@prisma/client";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth-options";

import { generateVerificationToken } from "@/lib/tokens";
import { sendVerificationEmail } from "@/lib/mail";
import { isValidRegisterPassword, parseSafe, registerSchema } from "@/lib/validation";

function maskEmail(email: string | null) {
  if (!email) return null;
  const [local, domain] = email.split("@");
  if (!domain) return null;
  return `${local.slice(0, 1)}***@${domain}`;
}

export async function GET(request: Request) {
  try {
    const session = await getServerSession(authOptions);
    const currentUserId = session?.user?.id;
    if (!currentUserId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const { searchParams } = new URL(request.url);
    const query = (searchParams.get("q") ?? "").trim();

    // Kullanıcı listesi dışarıya açılmaz: en az 2 karakterlik bir arama gerekir.
    if (query.length < 2) {
      return NextResponse.json([]);
    }

    const found = await db.user.findMany({
      where: {
        // Silinmiş (anonimleştirilmiş) hesaplar e-postasız kalır; aramada çıkmaz.
        email: { not: null },
        OR: [
          { name: { contains: query, mode: "insensitive" } },
          { email: { equals: query, mode: "insensitive" } },
        ],
        NOT: { id: currentUserId },
      },
      select: { id: true, email: true, name: true, image: true },
      take: 5,
    });

    // E-posta yalnızca tam adres yazılarak bulunduysa görünür; isim aramasında maskelenir.
    const users = found.map((u) => ({
      ...u,
      email: u.email && u.email.toLowerCase() === query.toLowerCase() ? u.email : maskEmail(u.email),
    }));

    return NextResponse.json(users);
  } catch (error) {
    console.error("API Hatası:", error);
    return NextResponse.json(
      { error: "Failed to fetch users" },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {

  try {
    const raw = await req.json();
    const parsed = parseSafe(registerSchema, raw);
    if (!parsed.ok) {
      const weak = typeof raw?.password === "string" && !isValidRegisterPassword(raw.password);
      return NextResponse.json(
        { error: weak ? "Şifre en az 6 karakter olmalı; 1 büyük harf, 1 küçük harf ve 1 rakam içermeli." : "Invalid body", details: parsed.error },
        { status: 400 },
      );
    }
    const { name, email, password, locale } = parsed.data;

    const existingUser = await db.user.findUnique({ where: { email } });
    if (existingUser) {
      return NextResponse.json(
        { error: "Bu email zaten kayıtlı" },
        { status: 409 }
      );
    }

    // Kullanıcı Oluşturma
    const hashedPassword = await bcrypt.hash(password, 10);

    const newUser = await db.user.create({
      data: {
        email,
        password: hashedPassword,
        name,
        image: "",
        emailVerified: null,
        ...(locale && { locale }),
      } as Prisma.UserUncheckedCreateInput,
    });

    // Token Oluşturma
    const verificationToken = await generateVerificationToken(email);

    // Mail Gönderme
    // Gönderim hatası sendVerificationEmail içinde loglanır; kullanıcı "kodu tekrar gönder" ile yeniden isteyebilir.
    await sendVerificationEmail(
      verificationToken.email,
      verificationToken.token,
      newUser.locale,
    );

    return NextResponse.json({
      user: { id: newUser.id, email: newUser.email, name: newUser.name },
      message: "Kayıt başarılı, doğrulama maili gönderildi.", // Frontend bunu yakalamalı
    });
  } catch (error) {
    console.error("Kayıt hatası:", error);
    return NextResponse.json(
      { error: "Sunucu hatası oluştu" },
      { status: 500 }
    );
  }
}
