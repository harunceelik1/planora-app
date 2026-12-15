"use server";

import { z } from "zod";
import { db } from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth-options";
import { revalidatePath } from "next/cache";
import type { UpdateProfileInput } from "@/types/shared";
import { normalizePhone } from "@/lib/phone";

// Sadece kullanıcının düzenleyebileceği alanlar. Server action'a istemciden ne gelirse
// gelsin (email, password, emailVerified...) bu listenin dışındakiler yok sayılır.
const optionalText = z.string().trim().max(200).nullable().optional();
const updateProfileSchema = z.object({
  name: optionalText,
  location: optionalText,
  jobTitle: optionalText,
  timezone: optionalText,
  birthdate: z.string().max(40).nullable().optional(),
  phone: z.string().trim().max(40).nullable().optional(),
  bio: z.string().trim().max(300).nullable().optional(),
  image: z.string().url().max(2000).nullable().optional().or(z.literal("")),
});

export async function updateProfile(values: UpdateProfileInput) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return { error: "Yetkisiz erişim" };

  const parsed = updateProfileSchema.safeParse(values);
  if (!parsed.success) return { error: "Geçersiz profil bilgisi." };
  const { birthdate, ...rest } = parsed.data;

  const birthdateValue = birthdate ? new Date(birthdate) : null;
  if (birthdateValue && Number.isNaN(birthdateValue.getTime())) {
    return { error: "Geçersiz doğum tarihi." };
  }

  // Telefon varsa uluslararası biçime (+905551234567) çevrilir; geçersizse reddedilir.
  let phone: string | null | undefined = rest.phone;
  if (phone) {
    phone = normalizePhone(phone);
    if (!phone) return { error: "Geçersiz telefon numarası." };
  } else if (phone === "") {
    phone = null;
  }

  try {
    await db.user.update({
      where: { id: session.user.id },
      data: {
        ...rest,
        phone,
        ...(birthdate !== undefined && { birthdate: birthdateValue }),
      },
    });

    revalidatePath("/profile");
    return { success: true };
  } catch (error: unknown) {
    console.error("updateProfile error:", error);
    return { error: "Güncelleme başarısız oldu." };
  }
}
