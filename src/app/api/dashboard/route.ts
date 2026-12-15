import { NextResponse } from "next/server";
import { db } from "@/lib/prisma";
import { getSessionUserId, publicUserSelect } from "@/lib/project-access";

/**
 * @route GET /api/dashboard
 * @desc Özet sayfası için: kullanıcıya atanmış açık görevler, aktif sprintler ve son hareketler.
 * Sadece üyesi olunan projelerden veri döner.
 */
export async function GET() {
  const userId = await getSessionUserId();
  if (!userId) {
    return NextResponse.json({ error: "Lütfen Giriş Yapın." }, { status: 401 });
  }

  try {
    const memberOf = { members: { some: { userId } } };
    const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

    const [myIssues, doneThisWeek, activeSprints, activities] = await Promise.all([
      db.issue.findMany({
        where: {
          assigneeId: userId,
          status: { in: ["TODO", "IN_PROGRESS"] },
          project: memberOf,
        },
        orderBy: [{ dueDate: { sort: "asc", nulls: "last" } }, { updatedAt: "desc" }],
        take: 60,
        select: {
          id: true,
          title: true,
          number: true,
          status: true,
          priority: true,
          dueDate: true,
          project: { select: { id: true, projectName: true, projectKey: true } },
        },
      }),
      db.issue.count({
        where: {
          assigneeId: userId,
          status: "DONE",
          updatedAt: { gte: weekAgo },
          project: memberOf,
        },
      }),
      db.sprint.findMany({
        where: { status: "ACTIVE", project: memberOf },
        orderBy: { endDate: { sort: "asc", nulls: "last" } },
        take: 6,
        select: {
          id: true,
          name: true,
          endDate: true,
          project: { select: { id: true, projectName: true, projectKey: true } },
          issues: { select: { status: true } },
        },
      }),
      db.issueActivity.findMany({
        where: { project: memberOf },
        orderBy: { createdAt: "desc" },
        take: 8,
        select: {
          id: true,
          type: true,
          createdAt: true,
          user: { select: publicUserSelect },
          issue: { select: { id: true, title: true, number: true } },
          project: { select: { id: true, projectKey: true } },
        },
      }),
    ]);

    return NextResponse.json({
      myIssues,
      doneThisWeek,
      activeSprints: activeSprints.map(({ issues, ...sprint }) => ({
        ...sprint,
        total: issues.length,
        done: issues.filter((i) => i.status === "DONE").length,
      })),
      activities,
    });
  } catch (error: unknown) {
    console.error("Özet verisi getirilemedi:", error instanceof Error ? error.message : error);
    return NextResponse.json({ error: "Özet verisi getirilemedi." }, { status: 500 });
  }
}
