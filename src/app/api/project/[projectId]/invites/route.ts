import { NextResponse } from "next/server";
import { db } from "@/lib/prisma";
import { getProjectMembership, getSessionUserId } from "@/lib/project-access";
import { generateInviteToken, hashInviteToken, INVITE_TTL_MS } from "@/lib/invites";

interface RouteParams {
  params: Promise<{ projectId: string }>;
}

/**
 * @route POST /api/project/:projectId/invites
 * @desc Yeni bir süreli davet linki oluşturur. Sadece OWNER/ADMIN.
 *       Ham anahtar yalnızca bu cevapta bir kez döner.
 */
export async function POST(req: Request, { params }: RouteParams) {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { projectId } = await params;
  const membership = await getProjectMembership(projectId, userId);
  if (!membership) return NextResponse.json({ error: "Proje bulunamadı" }, { status: 404 });
  if (membership.role === "MEMBER") {
    return NextResponse.json(
      { error: "Davet linki oluşturmak için proje yöneticisi olmalısınız." },
      { status: 403 },
    );
  }

  // Davet edilecek rol: varsayılan MEMBER. Yönetici daveti yalnızca proje lideri oluşturabilir.
  const body = await req.json().catch(() => null);
  const role = body?.role === "ADMIN" ? "ADMIN" : "MEMBER";
  if (role === "ADMIN" && membership.role !== "OWNER") {
    return NextResponse.json(
      { error: "Yönetici daveti yalnızca proje lideri oluşturabilir." },
      { status: 403 },
    );
  }

  const token = generateInviteToken();
  const invite = await db.projectInvite.create({
    data: {
      tokenHash: hashInviteToken(token),
      projectId,
      createdById: userId,
      role,
      expiresAt: new Date(Date.now() + INVITE_TTL_MS),
    },
    select: { id: true, expiresAt: true, role: true },
  });

  return NextResponse.json({ token, id: invite.id, role: invite.role, expiresAt: invite.expiresAt }, { status: 201 });
}

/**
 * @route GET /api/project/:projectId/invites
 * @desc Aktif (iptal edilmemiş, süresi dolmamış) davetleri listeler. Sadece OWNER/ADMIN.
 *       Ham anahtar saklanmadığı için linkler burada görünmez.
 */
export async function GET(_req: Request, { params }: RouteParams) {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { projectId } = await params;
  const membership = await getProjectMembership(projectId, userId);
  if (!membership) return NextResponse.json({ error: "Proje bulunamadı" }, { status: 404 });
  if (membership.role === "MEMBER") {
    return NextResponse.json({ error: "Yetkiniz yok." }, { status: 403 });
  }

  const invites = await db.projectInvite.findMany({
    where: { projectId, revokedAt: null, expiresAt: { gt: new Date() } },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      role: true,
      createdAt: true,
      expiresAt: true,
      createdBy: { select: { id: true, name: true } },
    },
  });
  return NextResponse.json({ invites });
}

/**
 * @route DELETE /api/project/:projectId/invites
 * @desc Davet linklerini iptal eder (`?inviteId=` ile tek link, yoksa hepsi). Sadece OWNER/ADMIN.
 */
export async function DELETE(req: Request, { params }: RouteParams) {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { projectId } = await params;
  const membership = await getProjectMembership(projectId, userId);
  if (!membership) return NextResponse.json({ error: "Proje bulunamadı" }, { status: 404 });
  if (membership.role === "MEMBER") {
    return NextResponse.json({ error: "Yetkiniz yok." }, { status: 403 });
  }

  // ?inviteId=... verilirse yalnızca o davet, verilmezse tüm aktif davetler iptal edilir.
  const inviteId = new URL(req.url).searchParams.get("inviteId");

  const result = await db.projectInvite.updateMany({
    where: {
      projectId,
      revokedAt: null,
      expiresAt: { gt: new Date() },
      ...(inviteId ? { id: inviteId } : {}),
    },
    data: { revokedAt: new Date() },
  });

  return NextResponse.json({ revoked: result.count });
}
