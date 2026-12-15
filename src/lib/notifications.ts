import { NotificationType, Prisma } from "@prisma/client";
import { db } from "@/lib/prisma";
import { sendTaskReminderEmail } from "@/lib/mail";
import { getNotificationTranslator } from "@/lib/server-i18n";

// Hatırlatma eşikleri (dakika cinsinden)
const DUE_IN_3_DAYS_MINUTES = 3 * 24 * 60;

type IssueWithReminderContext = Prisma.IssueGetPayload<{
  include: {
    assignee: true;
    project: true;
  };
}>;

function getMinutesUntilDue(dueDate: Date) {
  return Math.ceil((dueDate.getTime() - Date.now()) / (60 * 1000));
}

export function getReminderType(minutesUntilDue: number): NotificationType | null {
  if (minutesUntilDue <= 0) return NotificationType.OVERDUE;
  if (minutesUntilDue <= 24 * 60) return NotificationType.DUE_TODAY;
  if (minutesUntilDue <= 2 * 24 * 60) return NotificationType.DUE_TOMORROW;
  if (minutesUntilDue <= DUE_IN_3_DAYS_MINUTES) return NotificationType.DUE_IN_3_DAYS;
  return null;
}

/** Bildirim ve e-posta metnini, görevin atandığı kişinin kayıtlı dilinde üretir. */
export function getReminderContent(
  issue: IssueWithReminderContext,
  type: NotificationType,
  projectUrl?: string,
) {
  const { t, locale } = getNotificationTranslator(issue.assignee?.locale);
  const code = `${issue.project.projectKey}-${issue.number}`;
  const dueDateLabel = new Intl.DateTimeFormat(locale, {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(issue.dueDate!);

  return {
    locale,
    title: t(`reminder.${type}.title`),
    message: t(`reminder.${type}.message`, { code }),
    emailDueLabel: `${dueDateLabel} (${t(`reminder.${type}.dueSuffix`)})`,
    statusLabel: t(`status.${issue.status}`),
    projectUrl,
  };
}

export async function processDueTaskReminders() {
  const issues = await db.issue.findMany({
    where: {
      // Sadece önümüzdeki 3 gün içinde biten veya gecikmiş görevler hatırlatma alır;
      // daha ileri tarihli görevleri hiç çekmeye gerek yok.
      dueDate: { not: null, lte: new Date(Date.now() + DUE_IN_3_DAYS_MINUTES * 60 * 1000) },
      status: { notIn: ["DONE", "CANCELLED"] },
      assigneeId: { not: null },
    },
    include: {
      assignee: true,
      project: true,
    },
  });

  const results = {
    processed: 0,
    created: 0,
    emailed: 0,
    skipped: 0,
  };

  for (const issue of issues) {
    results.processed += 1;

    if (!issue.assignee || !issue.assignee.email || !issue.dueDate) {
      results.skipped += 1;
      continue;
    }

    const minutesUntilDue = getMinutesUntilDue(issue.dueDate);
    const type = getReminderType(minutesUntilDue);

    if (!type) {
      results.skipped += 1;
      continue;
    }

    const content = getReminderContent(issue, type);
    const projectUrl = process.env.NEXT_PUBLIC_APP_URL
      ? `${process.env.NEXT_PUBLIC_APP_URL}/${content.locale}/main/projects/${issue.projectId}`
      : undefined;

    const notification = await db.notification.upsert({
      where: {
        userId_issueId_type: {
          userId: issue.assignee.id,
          issueId: issue.id,
          type,
        },
      },
      update: {},
      create: {
        userId: issue.assignee.id,
        issueId: issue.id,
        type,
        title: content.title,
        message: content.message,
      },
    });

    const wasExisting = notification.emailSentAt !== null;
    if (!wasExisting) {
      results.created += 1;
    }

    if (notification.emailSentAt) {
      continue;
    }

    // Kullanıcı e-posta hatırlatmalarını kapattıysa yalnızca uygulama içi bildirim kalır.
    if (!issue.assignee.emailReminders) {
      continue;
    }

    const emailResult = await sendTaskReminderEmail(issue.assignee.email, {
      locale: content.locale,
      recipientName: issue.assignee.name,
      issueTitle: issue.title,
      projectName: issue.project.projectName,
      dueLabel: content.emailDueLabel,
      statusLabel: content.statusLabel,
      projectUrl,
    });

    if (emailResult.success) {
      await db.notification.update({
        where: { id: notification.id },
        data: { emailSentAt: new Date() },
      });
      results.emailed += 1;
    }
  }

  return results;
}
