import { NextResponse } from "next/server";
import { db } from "@/lib/prisma";
import { getProjectMembership, getSessionUserId } from "@/lib/project-access";
import { hashInviteToken } from "@/lib/invites";
import { checkRateLimit } from "@/lib/rateLimiter";
import { acceptInviteSchema, parseSafe } from "@/lib/validation";

/**
 * @route POST /api/invites/accept
 * @desc Geçerli bir davet anahtarıyla oturumdaki kullanıcıyı projeye MEMBER olarak ekler.
 */
export async function POST(req: Request) {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const limit = await checkRateLimit(`invite-accept:${userId}`, 10, 15 * 60 * 1000);
  if (limit.limited) {
    return NextResponse.json({ error: "Çok fazla deneme. Lütfen daha sonra tekrar deneyin." }, { status: 429 });
  }

  const parsed = parseSafe(acceptInviteSchema, await req.json().catch(() => null));
  if (!parsed.ok) return NextResponse.json({ error: "invalid" }, { status: 400 });

  const invite = await db.projectInvite.findUnique({
    where: { tokenHash: hashInviteToken(parsed.data.token) },
    select: { projectId: true, expiresAt: true, revokedAt: true, role: true },
  });

  if (!invite || invite.revokedAt) {
    return NextResponse.json({ error: "invalid" }, { status: 404 });
  }
  if (invite.expiresAt < new Date()) {
    return NextResponse.json({ error: "expired" }, { status: 410 });
  }

  if (await getProjectMembership(invite.projectId, userId)) {
    return NextResponse.json({ projectId: invite.projectId, alreadyMember: true });
  }

  await db.projectMember.createMany({
    data: [{ projectId: invite.projectId, userId, role: invite.role }],
    skipDuplicates: true,
  });

  return NextResponse.json({ projectId: invite.projectId, alreadyMember: false });
}
