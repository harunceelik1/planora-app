import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth-options";
import { db } from "@/lib/prisma";

/** @route GET /api/profile/sessions — kullanıcının açık oturumları (cihazları). */
export async function GET() {
  const session = await getServerSession(authOptions);
  const userId = session?.user?.id;
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const rows = await db.userSession.findMany({
    where: { userId },
    orderBy: { lastActive: "desc" },
    select: { id: true, userAgent: true, ip: true, createdAt: true, lastActive: true },
  });
  return NextResponse.json({
    sessions: rows.map((r) => ({ ...r, current: r.id === session.user.sid })),
  });
}

/**
 * @route DELETE /api/profile/sessions
 * @desc  Gövde `{ id }` ise o cihazın, değilse bu cihaz dışındaki tüm cihazların oturumunu kapatır.
 */
export async function DELETE(req: Request) {
  const session = await getServerSession(authOptions);
  const userId = session?.user?.id;
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => null);
  const id = typeof body?.id === "string" ? body.id : null;

  if (id) {
    await db.userSession.deleteMany({ where: { id, userId } });
  } else {
    await db.userSession.deleteMany({
      where: { userId, ...(session.user.sid ? { id: { not: session.user.sid } } : {}) },
    });
  }
  return NextResponse.json({ success: true });
}
