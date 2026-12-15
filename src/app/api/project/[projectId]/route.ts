import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth-options";
import { db } from "@/lib/prisma";
import { getProjectMembership } from "@/lib/project-access";

interface RouteParams {
  params: Promise<{ projectId: string }>;
}

export async function GET(request: Request, { params }: RouteParams) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { projectId } = await params;

  // Proje detayları (görevler, üyelerin e-postaları) sadece üyelere açıktır.
  if (!(await getProjectMembership(projectId, session.user.id))) {
    return NextResponse.json({ error: "Bulunamadı" }, { status: 404 });
  }

  const baseInclude = {
    sprints: {
      orderBy: { createdAt: "asc" as const },
      select: {
        id: true,
        name: true,
        status: true,
        startDate: true,
        endDate: true,
      },
    },
    owner: { select: { id: true, name: true, image: true } },
    members: {
      select: {
        id: true,
        role: true,
        createdAt: true,
        user: {
          select: {
            id: true,
            name: true,
            image: true,
            email: true,
            location: true,
            jobTitle: true,
          },
        },
      },
    },
  };

  let project;

  try {
    project = await db.project.findUnique({
      where: { id: projectId },
      include: {
        ...baseInclude,
        issues: {
          orderBy: { order: "asc" },
          select: {
            id: true,
            number: true,
            title: true,
            description: true,
            labels: true,
            status: true,
            priority: true,
            order: true,
            sprintId: true,
            assigneeId: true,
            createdAt: true,
            updatedAt: true,
            startDate: true,
            dueDate: true,
            storyPoints: true,
            reporterId: true,
            assignee: { select: { id: true, name: true, image: true } },
            _count: { select: { comments: true } },
          },
        },
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const isLabelsMismatch =
      message.includes("labels") ||
      message.includes("column") ||
      message.includes("Unknown arg");

    if (!isLabelsMismatch) {
      throw error;
    }

    project = await db.project.findUnique({
      where: { id: projectId },
      include: {
        ...baseInclude,
        issues: {
          orderBy: { order: "asc" },
          select: {
            id: true,
            number: true,
            title: true,
            description: true,
            status: true,
            priority: true,
            order: true,
            sprintId: true,
            assigneeId: true,
            createdAt: true,
            updatedAt: true,
            startDate: true,
            dueDate: true,
            storyPoints: true,
            reporterId: true,
            assignee: { select: { id: true, name: true, image: true } },
            _count: { select: { comments: true } },
          },
        },
      },
    });

    if (project) {
      project = {
        ...project,
        issues: project.issues.map((issue) => ({
          ...issue,
          labels: [],
        })),
      };
    }
  }

  if (!project) {
    return NextResponse.json({ error: "Bulunamadı" }, { status: 404 });
  }

  return NextResponse.json(project);
}

export async function PATCH(request: Request, { params }: RouteParams) {
  try {
    const session = await getServerSession(authOptions);
    const currentUserId = session?.user?.id as string | undefined;

    if (!currentUserId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { projectId } = await params;
    const body = await request.json();
    const { name, ownerId, key, image, icon, color } = body;

    // Ad ve anahtar doğrulaması (boş bırakılırsa değişmez).
    if (name !== undefined && (typeof name !== "string" || !name.trim() || name.trim().length > 60)) {
      return NextResponse.json({ error: "Proje adı 1-60 karakter olmalıdır." }, { status: 400 });
    }
    if (key !== undefined && (typeof key !== "string" || !/^[A-Z0-9]{1,5}$/.test(key.trim().toUpperCase()))) {
      return NextResponse.json(
        { error: "Proje anahtarı 1-5 harf veya rakamdan oluşmalıdır." },
        { status: 400 },
      );
    }

    const existingProject = await db.project.findUnique({
      where: { id: projectId },
      select: { ownerId: true },
    });

    if (!existingProject) {
      return NextResponse.json({ error: "Proje yok" }, { status: 404 });
    }

    if (existingProject.ownerId !== currentUserId) {
      return NextResponse.json(
        { error: "Bu işlem için yetkiniz yok. Sadece proje sahibi yapabilir." },
        { status: 403 },
      );
    }

    const oldOwnerId = existingProject.ownerId;

    // Yeni sahip, projenin mevcut bir üyesi olmak zorundadır.
    if (ownerId && ownerId !== oldOwnerId) {
      const target = await db.projectMember.findFirst({
        where: { projectId, userId: ownerId },
        select: { id: true },
      });
      if (!target) {
        return NextResponse.json(
          { error: "Yeni sahip projenin üyesi olmalıdır." },
          { status: 400 },
        );
      }
    }

    if (ownerId && ownerId !== oldOwnerId) {
      const result = await db.$transaction([
        db.project.update({
          where: { id: projectId },
          data: {
            ownerId,
            ...(name && { projectName: name.trim() }),
            ...(key && { projectKey: key.trim().toUpperCase() }),
            ...(image !== undefined && { image }),
            ...(icon !== undefined && { icon }),
            ...(color !== undefined && { color }),
          },
        }),
        db.projectMember.upsert({
          where: {
            userId_projectId: { userId: oldOwnerId, projectId },
          },
          create: { userId: oldOwnerId, projectId, role: "ADMIN" },
          update: { role: "ADMIN" },
        }),
        db.projectMember.upsert({
          where: {
            userId_projectId: { userId: ownerId, projectId },
          },
          create: { userId: ownerId, projectId, role: "OWNER" },
          update: { role: "OWNER" },
        }),
      ]);

      return NextResponse.json(result[0]);
    }

    const simpleUpdate = await db.project.update({
      where: { id: projectId },
      data: {
        ...(name && { projectName: name.trim() }),
        ...(key && { projectKey: key.trim().toUpperCase() }),
        ...(image !== undefined && { image }),
        ...(icon !== undefined && { icon }),
        ...(color !== undefined && { color }),
      },
    });

    return NextResponse.json(simpleUpdate);
  } catch (error) {
    // projectKey benzersizdir: başka bir projede kullanılıyorsa 500 yerine anlaşılır hata dön.
    if (typeof error === "object" && error && "code" in error && (error as { code?: string }).code === "P2002") {
      return NextResponse.json({ error: "Bu proje anahtarı zaten kullanılıyor." }, { status: 409 });
    }
    console.error("Güncelleme hatası:", error);
    return NextResponse.json({ error: "İşlem başarısız" }, { status: 500 });
  }
}

export async function DELETE(request: Request, { params }: RouteParams) {
  try {
    const session = await getServerSession(authOptions);
    const currentUserId = session?.user?.id as string | undefined;

    if (!currentUserId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { projectId } = await params;
    const project = await db.project.findUnique({
      where: { id: projectId },
      select: { ownerId: true },
    });

    if (!project) {
      return NextResponse.json({ error: "Proje bulunamadı" }, { status: 404 });
    }

    if (project.ownerId !== currentUserId) {
      return NextResponse.json(
        { error: "Sadece proje sahibi silebilir" },
        { status: 403 },
      );
    }

    // IssueActivity tablosunda cascade olmayan kayıtlar proje silmeyi engellemesin.
    await db.$transaction([
      db.issueActivity.deleteMany({ where: { projectId } }),
      db.project.delete({ where: { id: projectId } }),
    ]);

    return NextResponse.json({ message: "Silindi" });
  } catch (error) {
    console.error("Proje silme hatası:", error);
    return NextResponse.json({ error: "Proje silinemedi" }, { status: 500 });
  }
}
