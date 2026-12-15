import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/prisma";
import { getSessionUserId } from "@/lib/project-access";

const schema = z.object({ emailReminders: z.boolean() });

/** @route PATCH /api/profile/preferences — e-posta hatırlatma tercihi. */
export async function PATCH(req: Request) {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid" }, { status: 400 });

  await db.user.update({ where: { id: userId }, data: parsed.data });
  return NextResponse.json(parsed.data);
}
