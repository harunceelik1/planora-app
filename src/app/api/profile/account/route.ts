import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { db } from "@/lib/prisma";
import { getSessionUserId } from "@/lib/project-access";
import { checkRateLimit } from "@/lib/rateLimiter";

const schema = z.object({
  email: z.string().min(1), // onay için yazılan e-posta
  password: z.string().optional(),
});

/**
 * @route DELETE /api/profile/account
 * @desc  Hesabı kapatır. Görev, yorum ve etkinlik geçmişi başka kullanıcıların verisini de
 *        içerdiği için kayıt silinmez, kişisel bilgilerden arındırılır (anonimleştirilir).
 *        Sahibi olunan proje varsa önce devredilmeli ya da silinmelidir.
 */
export async function DELETE(req: Request) {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ code: "unauthorized" }, { status: 401 });

  const limit = await checkRateLimit(`delete-account:${userId}`, 5, 15 * 60 * 1000);
  if (limit.limited) return NextResponse.json({ code: "tooManyAttempts" }, { status: 429 });

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ code: "invalid" }, { status: 400 });

  const user = await db.user.findUnique({
    where: { id: userId },
    select: { email: true, password: true },
  });
  if (!user) return NextResponse.json({ code: "unauthorized" }, { status: 401 });

  if (!user.email || parsed.data.email.trim().toLowerCase() !== user.email.toLowerCase()) {
    return NextResponse.json({ code: "emailMismatch" }, { status: 400 });
  }
  if (user.password) {
    if (!parsed.data.password || !(await bcrypt.compare(parsed.data.password, user.password))) {
      return NextResponse.json({ code: "wrongPassword" }, { status: 400 });
    }
  }

  const ownedProjects = await db.project.count({ where: { ownerId: userId } });
  if (ownedProjects > 0) {
    return NextResponse.json({ code: "ownsProjects", count: ownedProjects }, { status: 409 });
  }

  await db.$transaction([
    db.issue.updateMany({ where: { assigneeId: userId }, data: { assigneeId: null } }),
    db.projectMember.deleteMany({ where: { userId } }),
    db.favoriteProject.deleteMany({ where: { userId } }),
    db.notification.deleteMany({ where: { userId } }),
    db.projectInvite.deleteMany({ where: { createdById: userId } }),
    db.userSession.deleteMany({ where: { userId } }),
    db.account.deleteMany({ where: { userId } }),
    db.user.update({
      where: { id: userId },
      data: {
        name: "Deleted user",
        email: null,
        password: null,
        image: null,
        phone: null,
        bio: null,
        location: null,
        jobTitle: null,
        birthdate: null,
        emailVerified: null,
        emailReminders: false,
        sessionVersion: { increment: 1 },
      },
    }),
  ]);

  return NextResponse.json({ success: true });
}
