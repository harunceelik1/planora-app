"use server";

import { db } from "@/lib/prisma";
import { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth-options";
import { createIssueActivity } from "@/lib/issue-activity";
import { updateIssueDataSchema } from "@/lib/validation";
import {
  getProjectMembership,
  getSessionUserId,
  publicUserSelect,
} from "@/lib/project-access";

export async function updateIssueAssignee(
  issueId: string,
  assigneeId: string,
  projectId: string,
) {
  try {
    // ✅ Yetki kontrolü: Kullanıcı ve session kontrol
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return { error: "Yetkisiz işlem" };
    }

    // ✅ Kullanıcı bu projeye üye mi ve hangi rolde kontrol et
    const member = await db.projectMember.findFirst({
      where: {
        projectId: projectId,
        userId: session.user.id,
      },
    });

    if (!member) {
      return { error: "Bu projeye erişim yok" };
    }

    // ✅ Sadece ADMIN veya OWNER görevlere kişi atayabilir
    if (member.role === "MEMBER") {
      return { error: "Yalnızca yöneticiler görevlere kişi atayabilir" };
    }

    // önceki atamayı al
    const before = await db.issue.findUnique({
      where: { id: issueId },
      select: { assigneeId: true, projectId: true },
    });

    if (!before) return { error: "Görev bulunamadı" };
    // Görev başka projeye ait olamaz ve atanan kişi o projenin üyesi olmalı.
    if (before.projectId !== projectId) return { error: "Görev bulunamadı" };
    if (assigneeId && !(await getProjectMembership(projectId, assigneeId))) {
      return { error: "Atanan kişi projenin üyesi değil" };
    }

    const updated = await db.issue.update({
      where: { id: issueId },
      data: {
        assigneeId: assigneeId === "" ? null : assigneeId,
      },
    });

    // activity kaydı
    try {
      await createIssueActivity({
        issueId,
        projectId: before.projectId,
        userId: session.user.id,
        type: "ASSIGNEE_CHANGED",
        data: { from: before.assigneeId ?? null, to: assigneeId === "" ? null : assigneeId },
      });
    } catch (err) {
      console.error("Activity create failed:", err);
    }

    // 🚀 PROJEYİ "DÜRT" (TOUCH): Projenin updatedAt tarihini güncelle
    await db.project.update({
      where: { id: projectId },
      data: { updatedAt: new Date() },
    });

    revalidatePath("/", "layout");
    return { success: true };
  } catch (error) {
    return { error: "Atama yapılamadı." };
  }
}

export type UpdateIssueDataInput = {
  description?: string;
  startDate?: string | null;
  dueDate?: string | null;
  status?: string;
  priority?: string;
  storyPoints?: number | null;
  labels?: string[];
};

export async function updateIssueData(issueId: string, input: UpdateIssueDataInput) {
  try {
    const parsed = updateIssueDataSchema.safeParse(input);
    if (!parsed.success) {
      return { success: false, error: "Geçersiz veri", code: "invalid" as const };
    }
    const data = parsed.data;

    // ✅ Yetki kontrolü: Kullanıcı ve session kontrol
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return { error: "Yetkisiz işlem" };
    }

    // ✅ İssue ve proje bilgisini al
    const issue = await db.issue.findUnique({
      where: { id: issueId },
      select: {
        projectId: true,
        assigneeId: true,
        status: true,
        startDate: true,
        dueDate: true,
        sprintId: true,
        priority: true,
        labels: true,
        title: true,
        description: true,
      },
    });

    if (!issue) {
      return { error: "Görev bulunamadı" };
    }

    // ✅ Kullanıcı bu projeye üye mi ve hangi rolde kontrol et
    const member = await db.projectMember.findFirst({
      where: {
        projectId: issue.projectId,
        userId: session.user.id,
      },
    });

    if (!member) {
      return { error: "Bu projeye erişim yok" };
    }

    // ✅ Yetki kuralı: ADMIN/OWNER her şeyi güncelleyebilir, MEMBER sadece kendi atandığı görevleri
    if (member.role === "MEMBER" && issue.assigneeId !== session.user.id) {
      return { error: "Sadece size atanan görevleri güncelleyebilirsiniz" };
    }

    const { startDate, dueDate, ...rest } = data;
    const updatePayload: Prisma.IssueUpdateInput = { ...rest };
    if (startDate !== undefined) {
      updatePayload.startDate = startDate ? new Date(startDate) : null;
    }
    if (dueDate !== undefined) {
      updatePayload.dueDate = dueDate ? new Date(dueDate) : null;
    }

    // Başlangıç, bitişten sonra olamaz (güncellenmeyen alan için mevcut değer kullanılır).
    const nextStart = startDate !== undefined ? (startDate ? new Date(startDate) : null) : issue.startDate;
    const nextDue = dueDate !== undefined ? (dueDate ? new Date(dueDate) : null) : issue.dueDate;
    if (nextStart && nextDue && nextStart.getTime() > nextDue.getTime()) {
      return { success: false, error: "Başlangıç tarihi bitiş tarihinden sonra olamaz", code: "startAfterDue" as const };
    }

    const updatedIssue = await db.issue.update({
      where: { id: issueId },
      data: updatePayload,
    });

    // activity: kaydet (tek bir güncelleme kaydı)
    try {
      await createIssueActivity({
        issueId,
        projectId: issue.projectId,
        userId: session.user.id,
        type: "ISSUE_UPDATED",
        data: {
          before: {
            assigneeId: issue.assigneeId ?? null,
            status: issue.status,
            startDate: issue.startDate ? issue.startDate.toISOString() : null,
            dueDate: issue.dueDate ? issue.dueDate.toISOString() : null,
            sprintId: issue.sprintId ?? null,
            priority: issue.priority,
            labels: issue.labels,
            title: issue.title,
            description: issue.description,
          },
          after: updatedIssue,
          fields: Object.keys(data),
        },
      });
    } catch (err) {
      console.error("Activity create failed:", err);
    }

    // 🚀 PROJEYİ "DÜRT" (TOUCH): updatedIssue içinden projectId'yi alıyoruz
    await db.project.update({
      where: { id: updatedIssue.projectId },
      data: { updatedAt: new Date() },
    });

    revalidatePath("/");
    return { success: true, data: updatedIssue };
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    console.error("GÖREV GÜNCELLEME HATASI DETAYI:", message);
    return { success: false, error: message || "Görev güncellenemedi." };
  }
}

export async function createComment(issueId: string, content: string) {
  try {
    // Yorumu yazan kişi her zaman oturumdaki kullanıcıdır; istemciden gelmez.
    const userId = await getSessionUserId();
    if (!userId) return { success: false, error: "Yetkisiz işlem" };

    if (!content?.trim()) return { success: false, error: "Yorum boş olamaz." };

    const issue = await db.issue.findUnique({
      where: { id: issueId },
      select: { projectId: true },
    });
    if (!issue || !(await getProjectMembership(issue.projectId, userId))) {
      return { success: false, error: "Görev bulunamadı." };
    }

    const comment = await db.comment.create({
      data: {
        content: content,
        issueId: issueId,
        userId: userId,
      },
      include: {
        user: { select: publicUserSelect },
        issue: { select: { projectId: true } },
      },
    });

    // activity: comment added
    try {
      await createIssueActivity({
        issueId,
        projectId: comment.issue.projectId,
        userId: userId,
        type: "COMMENT_ADDED",
        data: { commentId: comment.id, content: content },
      });
    } catch (err) {
      console.error("Activity create failed:", err);
    }

    // 🚀 PROJEYİ "DÜRT" (TOUCH)
    await db.project.update({
      where: { id: comment.issue.projectId },
      data: { updatedAt: new Date() },
    });

    revalidatePath("/", "layout");
    return { success: true, data: comment };
  } catch (error) {
    console.error("Yorum eklenirken hata:", error);
    return { success: false, error: "Yorum eklenemedi." };
  }
}

export async function deleteIssue(issueId: string) {
  try {
    const userId = await getSessionUserId();
    if (!userId) return { success: false, error: "Yetkisiz işlem" };

    const issue = await db.issue.findUnique({
      where: { id: issueId },
      select: { projectId: true, reporterId: true },
    });

    const membership = issue ? await getProjectMembership(issue.projectId, userId) : null;
    if (!issue || !membership) {
      return { success: false, error: "Gorev bulunamadi." };
    }
    // Yönetici/sahip her görevi silebilir; üye yalnızca kendi oluşturduğu görevi.
    if (membership.role === "MEMBER" && issue.reporterId !== userId) {
      return { success: false, error: "Yalnızca kendi oluşturduğunuz görevleri silebilirsiniz." };
    }

    // IssueActivity tablosunda RESTRICT kısıtı varsa görev silmeyi engellemesin.
    await db.$transaction([
      db.issueActivity.deleteMany({ where: { issueId } }),
      db.issue.delete({ where: { id: issueId } }),
    ]);

    await db.project.update({
      where: { id: issue.projectId },
      data: { updatedAt: new Date() },
    });

    revalidatePath("/");
    return { success: true };
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Gorev silinemedi.";
    console.error("GOREV SILME HATASI DETAYI:", message);
    return { success: false, error: message };
  }
}
