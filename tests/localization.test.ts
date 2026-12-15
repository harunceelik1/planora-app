import { describe, it, expect, vi } from "vitest";
import { db, signInAs, jsonRequest } from "./mocks";

const sendMock = vi.hoisted(() => vi.fn());
vi.mock("resend", () => ({
  Resend: class {
    emails = { send: sendMock };
  },
}));

import { getReminderContent } from "@/lib/notifications";
import { sendTaskReminderEmail, sendVerificationEmail } from "@/lib/mail";
import { escapeHtml } from "@/lib/server-i18n";
import { updateProfile } from "@/hooks/useUpdateProfile";
import { PATCH as setLocale } from "@/app/api/profile/locale/route";

const issue = (locale: string) =>
  ({
    number: 7,
    status: "IN_PROGRESS",
    dueDate: new Date("2026-12-24T12:00:00Z"),
    project: { projectKey: "PLN", projectName: "Planora" },
    assignee: { locale },
  }) as any;

describe("Hatırlatma metinleri", () => {
  it("İngilizce kullanıcıya İngilizce üretilir", () => {
    const c = getReminderContent(issue("en"), "DUE_TOMORROW");
    expect(c.title).toBe("Due tomorrow");
    expect(c.message).toBe("PLN-7 is due tomorrow.");
    expect(c.statusLabel).toBe("In Progress");
    expect(c.emailDueLabel).toBe("12/24/2026 (tomorrow)");
  });

  it("Türkçe kullanıcıya Türkçe üretilir", () => {
    const c = getReminderContent(issue("tr"), "OVERDUE");
    expect(c.title).toBe("Görev gecikti");
    expect(c.message).toBe("PLN-7 teslim tarihini geçti.");
    expect(c.statusLabel).toBe("Devam Ediyor");
    expect(c.emailDueLabel).toBe("24.12.2026 (gecikti)");
  });

  it("bilinmeyen dil varsayılan dile (tr) düşer", () => {
    expect(getReminderContent(issue("de"), "DUE_TODAY").title).toBe("Teslim tarihi bugün");
  });
});

describe("E-postalar", () => {
  it("görev başlığındaki HTML kaçışlanır ve e-posta alıcının dilinde gider", async () => {
    sendMock.mockResolvedValue({ data: { id: "m1" }, error: null });
    const result = await sendTaskReminderEmail("a@test.dev", {
      locale: "en",
      recipientName: "Ada",
      issueTitle: '<a href="https://evil.example">Click</a>',
      projectName: "Planora",
      dueLabel: "12/24/2026 (tomorrow)",
      statusLabel: "In Progress",
    });
    expect(result.success).toBe(true);
    const { subject, html } = sendMock.mock.calls[0][0];
    expect(subject).toBe('Upcoming task: <a href="https://evil.example">Click</a>');
    expect(html).not.toContain('<a href="https://evil.example">');
    expect(html).toContain("&lt;a href=&quot;https://evil.example&quot;&gt;Click&lt;/a&gt;");
    expect(html).toContain("Task reminder");
  });

  it("Resend hata döndürürse gönderim başarısız sayılır", async () => {
    sendMock.mockResolvedValue({ data: null, error: { message: "quota" } });
    const result = await sendVerificationEmail("a@test.dev", "123456", "tr");
    expect(result.success).toBe(false);
  });

  it("escapeHtml özel karakterleri dönüştürür", () => {
    expect(escapeHtml(`<b>"x" & 'y'</b>`)).toBe("&lt;b&gt;&quot;x&quot; &amp; &#39;y&#39;&lt;/b&gt;");
  });
});

describe("Profil ve dil tercihi", () => {
  it("profil güncellemesi email, şifre ve doğrulama alanlarını yok sayar", async () => {
    signInAs("u1");
    db.user.update.mockResolvedValue({});
    const result = await updateProfile({
      name: "Ada",
      email: "attacker@evil.example",
      password: "hash",
      emailVerified: new Date().toISOString(),
    } as any);
    expect(result).toEqual({ success: true });
    const data = db.user.update.mock.calls[0][0].data;
    expect(data).toEqual({ name: "Ada" });
  });

  it("dil tercihi sadece desteklenen dillerden biri olabilir", async () => {
    signInAs("u1");
    db.user.update.mockResolvedValue({});
    const bad = await setLocale(jsonRequest("http://t/x", { locale: "xx" }, { method: "PATCH" }));
    expect(bad.status).toBe(400);
    const ok = await setLocale(jsonRequest("http://t/x", { locale: "en" }, { method: "PATCH" }));
    expect(ok.status).toBe(200);
    expect(db.user.update.mock.calls[0][0]).toEqual({ where: { id: "u1" }, data: { locale: "en" } });
  });
});
