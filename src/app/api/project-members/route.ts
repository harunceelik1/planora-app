import { NextResponse } from "next/server";
import { db } from "@/lib/prisma";
import { Role } from "@prisma/client";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth-options";
import { getProjectMembership } from "@/lib/project-access";

export async function GET(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Yetkisiz işlem" }, { status: 401 });
    }
    const { searchParams } = new URL(req.url);
    const projectId = searchParams.get("projectId");
    if (!projectId) {
      return NextResponse.json({ error: "Eksik parametre" }, { status: 400 });
    }
    if (!(await getProjectMembership(projectId, session.user.id))) {
      return NextResponse.json({ error: "Proje bulunamadı" }, { status: 404 });
    }
    const members = await db.projectMember.findMany({
      where: { projectId: projectId },
      include: {
        user: { select: { id: true, name: true, email: true, image: true } },
      },
    });
    return NextResponse.json(members);
  } catch (error) {
    console.error("Üyeleri getirme hatası:", error);
    return NextResponse.json({ error: "Sunucu hatası" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    // 1. Oturum Kontrolü
    const session = await getServerSession(authOptions);
    const currentUserId = session?.user?.id;
    if (!currentUserId) {
      return NextResponse.json({ error: "Yetkisiz işlem" }, { status: 401 });
    }

    // 2. Veriyi Al (Hangi proje? Kimler eklenecek?)
    const raw = await req.json();
    const parsed = await import("@/lib/validation").then((m) => m.parseSafe(m.projectMembersAddSchema, raw));
    if (!parsed.ok) return NextResponse.json({ error: "Invalid body", details: parsed.error }, { status: 400 });
    const { projectId, userIds } = parsed.data;

    // 3. Yetki: Üyeyi yalnızca OWNER/ADMIN ekleyebilir.
    // Kullanıcının kendi katılımı sadece davet linkiyle olur: POST /api/invites/accept
    const membership = await getProjectMembership(projectId, currentUserId);
    if (!membership || membership.role === Role.MEMBER) {
      return NextResponse.json(
        { error: "Üye eklemek için proje yöneticisi olmalısınız." },
        { status: 403 },
      );
    }

    // Yalnızca gerçekten var olan, silinmemiş hesaplar eklenebilir.
    const validUsers = await db.user.findMany({
      where: { id: { in: userIds }, email: { not: null } },
      select: { id: true },
    });
    const validIds = new Set(validUsers.map((u) => u.id));
    if (validIds.size === 0) {
      return NextResponse.json({ error: "Kullanıcı bulunamadı." }, { status: 404 });
    }

    const existingMembers = await db.projectMember.findMany({
      where: {
        projectId,
        userId: { in: userIds },
      },
      select: { userId: true },
    });

    const existingMemberIds = new Set(existingMembers.map((member) => member.userId));

    const newMembers = userIds
      .filter((userId: string) => validIds.has(userId) && !existingMemberIds.has(userId))
      .map((userId: string) => ({
        projectId,
        userId,
        role: Role.MEMBER,
      }));

    let createdCount = 0;
    if (newMembers.length > 0) {
      const result = await db.projectMember.createMany({
        data: newMembers,
        skipDuplicates: true,
      });
      createdCount = result.count;
    }

    return NextResponse.json({
      message: "Kullanıcılar başarıyla eklendi.",
      count: createdCount,
    });
  } catch (error) {
    console.error("Üye ekleme hatası:", error);
    return NextResponse.json({ error: "Sunucu hatası" }, { status: 500 });
  }
}
// --- YENİ EKLENEN KISIM: ROL GÜNCELLEME (ADMIN YAPMA/GERİ ALMA) ---
export async function PATCH(req: Request) {
  try {
    // 1. Oturum Kontrolü
    const session = await getServerSession(authOptions);
    // @ts-ignore
    const currentUserId = session?.user?.id;

    if (!currentUserId) {
      return NextResponse.json({ error: "Yetkisiz işlem" }, { status: 401 });
    }

    // 2. Veriyi Al
    const body = await req.json();
    const parsed = await import("@/lib/validation").then((m) => m.parseSafe(m.projectMemberPatchSchema, body));
    if (!parsed.ok) return NextResponse.json({ error: "Invalid body", details: parsed.error }, { status: 400 });
    const { projectId, userId, role } = parsed.data;
    // userId: Rolü değişecek üyenin ID'si
    // role: "ADMIN" veya "MEMBER"

    if (!projectId || !userId || !role) {
      return NextResponse.json({ error: "Eksik veri" }, { status: 400 });
    }

    // 3. GÜVENLİK: İsteği yapan kişi bu projenin SAHİBİ (Owner) mi?
    // Sadece proje sahibi başkasına rol verebilir.
    const project = await db.project.findUnique({
      where: { id: projectId },
      select: { ownerId: true },
    });

    if (!project) {
      return NextResponse.json({ error: "Proje bulunamadı" }, { status: 404 });
    }

    if (project.ownerId !== currentUserId) {
      return NextResponse.json(
        { error: "Rol dağıtmak için proje sahibi olmalısınız." },
        { status: 403 }
      );
    }

    // Rolü değişecek kişi projenin üyesi olmalı.
    if (!(await getProjectMembership(projectId, userId))) {
      return NextResponse.json({ error: "Üye bulunamadı" }, { status: 404 });
    }

    // 4. Sahip kendi rolünü bu endpointten değiştiremez (Zaten Owner)
    if (userId === currentUserId) {
      return NextResponse.json(
        { error: "Proje sahibi rolünü buradan değiştiremez." },
        { status: 400 }
      );
    }

    // 5. Üyenin Rolünü Güncelle
    // Prisma'da composite key (projectId + userId) kullanılır
    const updatedMember = await db.projectMember.update({
      where: {
        userId_projectId: {
          projectId: projectId,
          userId: userId,
        },
      },
      data: {
        role: role, // "ADMIN" gönderirsen Yönetici olur
      },
      include: {
        user: { select: { id: true, name: true, image: true } },
      },
    });

    return NextResponse.json(updatedMember);
  } catch (error) {
    console.error("Rol güncelleme hatası:", error);
    return NextResponse.json({ error: "Sunucu hatası" }, { status: 500 });
  }
}
export async function DELETE(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json(
        { error: "Giriş yapmalısınız." },
        { status: 401 }
      );
    }

    const body = await req.json();
    const parsed = await import("@/lib/validation").then((m) => m.parseSafe(m.projectMemberDeleteSchema, body));
    if (!parsed.ok) return NextResponse.json({ error: "Invalid body", details: parsed.error }, { status: 400 });
    const { projectId, userId } = parsed.data; // userId: Atılacak kişinin ID'si

    // 1. İsteği yapan kişi bu projenin Sahibi (OWNER) mı?
    const project = await db.project.findUnique({
      where: { id: projectId },
      select: { ownerId: true },
    });

    if (!project) {
      return NextResponse.json({ error: "Proje bulunamadı." }, { status: 404 });
    }

    // Herkes kendi isteğiyle projeden ayrılabilir. Başkasını lider çıkarabilir;
    // yönetici yalnızca sıradan üyeleri (başka yöneticiyi ya da lideri değil) çıkarabilir.
    const isSelf = userId === session.user.id;
    const caller = await getProjectMembership(projectId, session.user.id);
    const target = await getProjectMembership(projectId, userId);

    // 2. Lider ayrılamaz: önce sahipliği devretmeli.
    if (isSelf && project.ownerId === session.user.id) {
      return NextResponse.json(
        { error: "Proje sahibi ayrılamaz. Önce sahipliği devredin." },
        { status: 400 }
      );
    }
    if (!isSelf) {
      const allowed =
        project.ownerId === session.user.id ||
        (caller?.role === "ADMIN" && target?.role === "MEMBER");
      if (!allowed) {
        return NextResponse.json(
          { error: "Bu üyeyi çıkarma yetkiniz yok." },
          { status: 403 }
        );
      }
    }

    if (!target) {
      return NextResponse.json({ error: "Üye bulunamadı." }, { status: 404 });
    }

    // 3. Üyeyi çıkar ve ardında kalanları temizle: o projedeki atamaları kalkar,
    // projeyi favorilerden çıkar (erişimi yokken listede görünmesin).
    await db.$transaction([
      db.projectMember.delete({
        where: { userId_projectId: { projectId, userId } },
      }),
      db.issue.updateMany({
        where: { projectId, assigneeId: userId },
        data: { assigneeId: null },
      }),
      db.favoriteProject.deleteMany({ where: { projectId, userId } }),
    ]);

    return NextResponse.json({ message: "Üye başarıyla çıkarıldı." });
  } catch (error) {
    console.error("Üye silme hatası:", error);
    return NextResponse.json(
      { error: "İşlem sırasında bir hata oluştu." },
      { status: 500 }
    );
  }
}
