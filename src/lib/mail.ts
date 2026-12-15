import { Resend } from "resend";
import { escapeHtml, getNotificationTranslator } from "@/lib/server-i18n";

const resend = new Resend(process.env.RESEND_API_KEY);
const FROM = "Planora <onboarding@resend.dev>";

type SendResult = { success: true; data: unknown } | { success: false; error: unknown };

/**
 * Resend hata durumunda istisna fırlatmaz, cevapta `error` döndürür.
 * Bu yüzden ikisi de kontrol edilir; aksi halde gönderilemeyen mail "gönderildi" sayılır.
 */
async function send(to: string, subject: string, html: string): Promise<SendResult> {
  try {
    const { data, error } = await resend.emails.send({ from: FROM, to, subject, html });
    if (error) return { success: false, error };
    return { success: true, data };
  } catch (error) {
    return { success: false, error };
  }
}

export const sendVerificationEmail = async (email: string, token: string, locale?: string | null) => {
  const { t } = getNotificationTranslator(locale);
  const result = await send(
    email,
    t("verificationEmail.subject"),
    `
      <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto;">
        <h2>${t("verificationEmail.heading")}</h2>
        <p>${t("verificationEmail.body")}</p>
        <div style="background: #f4f4f5; padding: 20px; border-radius: 8px; text-align: center; margin: 20px 0;">
          <span style="font-size: 32px; font-weight: bold; letter-spacing: 5px; color: #000;">${escapeHtml(token)}</span>
        </div>
        <p style="margin-top: 30px; font-size: 12px; color: #888;">${t("verificationEmail.ignore")}</p>
      </div>
    `,
  );
  if (!result.success) console.error("Verification mail error:", result.error);
  return result;
};

interface TaskReminderEmailPayload {
  locale?: string | null;
  recipientName?: string | null;
  issueTitle: string;
  projectName: string;
  dueLabel: string;
  statusLabel: string;
  projectUrl?: string;
}

export const sendTaskReminderEmail = async (email: string, payload: TaskReminderEmailPayload) => {
  const { t } = getNotificationTranslator(payload.locale);
  // Görev başlığı ve proje adı kullanıcı girdisidir; HTML'e kaçış yapılmadan eklenmez.
  const title = escapeHtml(payload.issueTitle);
  const name = escapeHtml(payload.recipientName || t("reminderEmail.defaultName"));

  const result = await send(
    email,
    // Konu satırı düz metindir, HTML olarak yorumlanmaz.
    t("reminderEmail.subject", { title: payload.issueTitle }),
    `
      <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; color: #0f172a;">
        <h2 style="margin-bottom: 12px;">${t("reminderEmail.heading")}</h2>
        <p>${t("reminderEmail.greeting", { name })}</p>
        <p>${t.markup("reminderEmail.intro", { title, strong: (chunks) => `<strong>${chunks}</strong>` })}</p>
        <div style="background: #f8fafc; border: 1px solid #e2e8f0; padding: 16px; border-radius: 12px; margin: 20px 0;">
          <p style="margin: 0 0 8px;"><strong>${t("reminderEmail.project")}:</strong> ${escapeHtml(payload.projectName)}</p>
          <p style="margin: 0 0 8px;"><strong>${t("reminderEmail.status")}:</strong> ${escapeHtml(payload.statusLabel)}</p>
          <p style="margin: 0;"><strong>${t("reminderEmail.due")}:</strong> ${escapeHtml(payload.dueLabel)}</p>
        </div>
        ${
          payload.projectUrl
            ? `<p><a href="${escapeHtml(payload.projectUrl)}" style="display: inline-block; background: #0f172a; color: #fff; text-decoration: none; padding: 10px 16px; border-radius: 999px;">${t("reminderEmail.viewTask")}</a></p>`
            : ""
        }
        <p style="margin-top: 24px; font-size: 12px; color: #64748b;">${t("reminderEmail.footer")}</p>
      </div>
    `,
  );
  if (!result.success) console.error("Task reminder mail error:", result.error);
  return result;
};
