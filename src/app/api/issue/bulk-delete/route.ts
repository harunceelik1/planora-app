import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth-options";
import { db } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { getProjectMembership } from "@/lib/project-access";

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session || !session.user?.email) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const raw = await req.json();
  const parsed = await import("@/lib/validation").then((m) => m.parseSafe(m.bulkDeleteSchema, raw));
  if (!parsed.ok) return NextResponse.json({ error: "Invalid body", details: parsed.error }, { status: 400 });
  const ids: string[] = parsed.data.ids;

  try {
    const userId = session.user.id;
    if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    // Tüm görevler var olmalı, aynı projeye ait olmalı ve kullanıcı o projenin üyesi olmalı.
    const issues = await db.issue.findMany({ where: { id: { in: ids } }, select: { projectId: true, reporterId: true } });
    const projectIds = new Set(issues.map((i) => i.projectId));
    if (issues.length !== new Set(ids).size || projectIds.size !== 1) {
      return NextResponse.json({ error: "Issue not found" }, { status: 404 });
    }
    const first = issues[0];
    const membership = await getProjectMembership(first.projectId, userId);
    if (!membership) {
      return NextResponse.json({ error: "Issue not found" }, { status: 404 });
    }
    // Üye yalnızca kendi oluşturduğu görevleri silebilir; yönetici/sahip hepsini.
    if (membership.role === "MEMBER" && issues.some((i) => i.reporterId !== userId)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    // Delete related activities and issues in a transaction
    await db.$transaction([
      db.issueActivity.deleteMany({ where: { issueId: { in: ids } } }),
      db.issue.deleteMany({ where: { id: { in: ids } } }),
    ]);

    await db.project.update({ where: { id: first.projectId }, data: { updatedAt: new Date() } });
    revalidatePath(`/main/projects/${first.projectId}`);
    revalidatePath("/", "layout");

    return NextResponse.json({ success: true, deleted: ids.length });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error || "Failed");
    console.error("Bulk delete error:", message);
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
